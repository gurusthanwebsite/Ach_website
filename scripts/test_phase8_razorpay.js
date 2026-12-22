const http = require("http");
const crypto = require("crypto");

const WEB_URL = "http://localhost:3000";
const TRUSTED_ORIGIN = "http://localhost:3000";

let passed = 0;
let failed = 0;

function check(cond, label, detail = "") {
  if (cond) {
    console.log(`PASS: ${label}`);
    passed++;
  } else {
    console.error(`FAIL: ${label}${detail ? " -> " + detail : ""}`);
    failed++;
  }
}

function extractCookies(res) {
  const setCookie = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  if (setCookie.length === 0) {
    const raw = res.headers.get("set-cookie");
    if (raw) setCookie.push(raw);
  }
  return setCookie;
}

function cookieHeaderFrom(setCookies) {
  return setCookies.map((c) => c.split(";")[0]).join("; ");
}

async function run() {
  console.log("=== Phase 8 Razorpay Readiness + Donation Audit Verification ===\n");
  const adminTestPassword = process.env.ADMIN_TEST_PASSWORD?.trim();
  const rzpSecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  const rzpWebhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  if (!adminTestPassword || !rzpSecret || !rzpWebhookSecret) {
    console.error("ERROR: ADMIN_TEST_PASSWORD, RAZORPAY_KEY_SECRET, and RAZORPAY_WEBHOOK_SECRET env vars are required.");
    process.exit(1);
  }

  // 1. Part 1 Public Policy Pages, Sitemap, Robots, 404
  for (const route of ["/privacy-policy", "/terms", "/refund-policy", "/contact", "/about", "/donate", "/sitemap.xml", "/robots.txt"]) {
    const res = await fetch(`${WEB_URL}${route}`);
    const text = await res.text();
    check(res.status === 200, `Public route ${route} renders (200)`);
    if (route === "/sitemap.xml") {
      check(!text.includes(".local"), "Sitemap does not use .local domain");
    }
    if (route === "/robots.txt") {
      check(text.includes("/connect/admin"), "Robots.txt disallows /connect/admin");
    }
  }
  const notFoundRes = await fetch(`${WEB_URL}/this-route-does-not-exist-qa`);
  check(notFoundRes.status === 404, `Custom 404 returns HTTP 404 (${notFoundRes.status})`);

  // 2. Admin login
  const adminLogin = await fetch(`${WEB_URL}/api/auth/admin/login`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, "Content-Type": "application/json" },
    body: JSON.stringify({ email: "admin@gurusthan.org", password: adminTestPassword }),
  });
  const adminCookie = cookieHeaderFrom(extractCookies(adminLogin));
  check(adminLogin.status === 200 && Boolean(adminCookie), "Admin login succeeds");

  // 3. Unauthenticated admin receipt & PDF access blocked
  const unauthAdminRec = await fetch(`${WEB_URL}/api/admin/donations/00000000-0000-0000-0000-000000000000/receipt`);
  check(unauthAdminRec.status === 401, `Unauthenticated GET /api/admin/donations/:id/receipt blocked (${unauthAdminRec.status})`);

  const unauthPdf = await fetch(`${WEB_URL}/api/donations/00000000-0000-0000-0000-000000000000/receipt/pdf`);
  check(unauthPdf.status === 401, `Unauthenticated GET /api/donations/:id/receipt/pdf blocked (${unauthPdf.status})`);

  // 4. Disabled simulated POST /api/donations
  const simRes = await fetch(`${WEB_URL}/api/donations`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, "Content-Type": "application/json" },
    body: JSON.stringify({ amount: 100, legalName: "Sim", phone: "+919900112233" }),
  });
  check(simRes.status === 410, `Simulated POST /api/donations disabled (${simRes.status})`);

  // 5. Validation on POST /api/donations/order (min Rs 10, bad mobile, bad PAN)
  const lowAmt = await fetch(`${WEB_URL}/api/donations/order`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, "Content-Type": "application/json" },
    body: JSON.stringify({ amount: 5, legalName: "Donor", contactPhone: "+919900112233" }),
  });
  check(lowAmt.status === 400, `Min ₹10 validation enforced (${lowAmt.status})`);

  const badPan = await fetch(`${WEB_URL}/api/donations/order`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, "Content-Type": "application/json" },
    body: JSON.stringify({ amount: 100, legalName: "Donor", contactPhone: "+919900112233", pan: "INVALID" }),
  });
  check(badPan.status === 400, `Invalid PAN validation enforced (${badPan.status})`);

  // 6. Successful Razorpay Order -> Invalid Signature Rejected -> Valid Signature Verified -> Receipt PDF
  const order1Res = await fetch(`${WEB_URL}/api/donations/order`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, "Content-Type": "application/json" },
    body: JSON.stringify({
      amount: 501,
      purpose: "ANNADANAM",
      legalName: "Phase8 Razorpay Test Donor",
      contactPhone: "+919911223344",
      contactEmail: "phase8donor@example.com",
      pan: "ABCDE1234F",
    }),
  });
  const order1Json = await order1Res.json();
  check(
    order1Res.status === 201 && Boolean(order1Json.orderId) && Boolean(order1Json.keyId),
    `POST /api/donations/order creates PENDING order (${order1Res.status})`,
    order1Json.error
  );

  const badVerify = await fetch(`${WEB_URL}/api/donations/verify`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, "Content-Type": "application/json" },
    body: JSON.stringify({
      donationId: order1Json.donationId,
      razorpay_order_id: order1Json.orderId,
      razorpay_payment_id: "pay_test_bad",
      razorpay_signature: "0".repeat(64),
    }),
  });
  check(badVerify.status === 400, `Invalid Razorpay signature rejected (${badVerify.status})`);

  const paymentId1 = `pay_test_${Date.now()}`;
  const sig1 = crypto
    .createHmac("sha256", rzpSecret)
    .update(`${order1Json.orderId}|${paymentId1}`)
    .digest("hex");

  const okVerify = await fetch(`${WEB_URL}/api/donations/verify`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, "Content-Type": "application/json" },
    body: JSON.stringify({
      donationId: order1Json.donationId,
      razorpay_order_id: order1Json.orderId,
      razorpay_payment_id: paymentId1,
      razorpay_signature: sig1,
    }),
  });
  const okVerifyJson = await okVerify.json();
  check(
    okVerify.status === 200 &&
      okVerifyJson.paymentStatus === "PAID" &&
      String(okVerifyJson.receiptNumber || "").startsWith("GST/"),
    `POST /api/donations/verify marks PAID and issues FY receipt (${okVerifyJson.receiptNumber})`,
    okVerifyJson.error
  );

  // Admin PDF receipt download
  const pdfRes = await fetch(`${WEB_URL}/api/donations/${order1Json.donationId}/receipt/pdf`, {
    headers: { Cookie: adminCookie },
  });
  const pdfBuf = Buffer.from(await pdfRes.arrayBuffer());
  check(
    pdfRes.status === 200 &&
      pdfRes.headers.get("content-type")?.includes("application/pdf") &&
      pdfBuf.toString("utf8", 0, 8).startsWith("%PDF-1.4"),
    `GET /api/donations/:id/receipt/pdf returns valid PDF (${pdfBuf.length} bytes)`
  );

  // 7. Failed & Dismissed checkout flow
  const order2Res = await fetch(`${WEB_URL}/api/donations/order`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, "Content-Type": "application/json" },
    body: JSON.stringify({
      amount: 100,
      purpose: "GIRIVALAM_SEVA",
      legalName: "Phase8 Failed Test Donor",
      contactPhone: "+919911223355",
    }),
  });
  const order2Json = await order2Res.json();
  const failRes = await fetch(`${WEB_URL}/api/donations/${order2Json.donationId}/failed`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, "Content-Type": "application/json" },
    body: JSON.stringify({ reason: "User card declined in test" }),
  });
  check(failRes.status === 200, `POST /api/donations/:id/failed marks FAILED (${failRes.status})`);

  // 8. Webhook signature verification + duplicate idempotency
  const order3Res = await fetch(`${WEB_URL}/api/donations/order`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, "Content-Type": "application/json" },
    body: JSON.stringify({
      amount: 200,
      purpose: "MEDITATION_SANCTUARY",
      legalName: "Phase8 Webhook Test Donor",
      contactPhone: "+919911223366",
    }),
  });
  const order3Json = await order3Res.json();
  const paymentId3 = `pay_wh_${Date.now()}`;
  const whPayload = JSON.stringify({
    event: "payment.captured",
    payload: { payment: { entity: { id: paymentId3, order_id: order3Json.orderId, amount: 20000 } } },
  });
  const whSig = crypto.createHmac("sha256", rzpWebhookSecret).update(whPayload).digest("hex");
  const whEvtId = `evt_${Date.now()}`;

  const badWh = await fetch(`${WEB_URL}/api/webhooks/razorpay`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Razorpay-Signature": "bad_sig", "X-Razorpay-Event-Id": whEvtId },
    body: whPayload,
  });
  check(badWh.status === 401, `Webhook rejects invalid signature (${badWh.status})`);

  const okWh1 = await fetch(`${WEB_URL}/api/webhooks/razorpay`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Razorpay-Signature": whSig, "X-Razorpay-Event-Id": whEvtId },
    body: whPayload,
  });
  check(okWh1.status === 200, `Webhook payment.captured processed (${okWh1.status})`);

  const okWh2 = await fetch(`${WEB_URL}/api/webhooks/razorpay`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Razorpay-Signature": whSig, "X-Razorpay-Event-Id": whEvtId },
    body: whPayload,
  });
  const okWh2Json = await okWh2.json();
  check(okWh2.status === 200 && okWh2Json.duplicate === true, "Duplicate webhook is idempotent (duplicate: true)");

  // 9. Razorpay refund API + Ledger & Reconciliation check
  const refundRes = await fetch(`${WEB_URL}/api/admin/donations/${order1Json.donationId}/refund`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, Cookie: adminCookie, "Content-Type": "application/json" },
    body: JSON.stringify({ amount: 101, reason: "Phase 8 Razorpay test refund" }),
  });
  check(refundRes.status === 200, `Admin Razorpay refund succeeds (${refundRes.status})`);

  const ledgerRes = await fetch(`${WEB_URL}/api/admin/ledger`, { headers: { Cookie: adminCookie } });
  const ledgerJson = await ledgerRes.json();
  check(
    ledgerRes.status === 200 &&
      Array.isArray(ledgerJson.entries) &&
      Array.isArray(ledgerJson.causeSummary) &&
      ledgerJson.razorpayReconciliation?.mismatchFlag === false,
    `GET /api/admin/ledger reconciles Razorpay vs Ledger cleanly (mismatch=${ledgerJson.razorpayReconciliation?.mismatchPaisa})`
  );

  // Clean up admin test session
  await fetch(`${WEB_URL}/api/auth/logout`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, Cookie: adminCookie, "Content-Type": "application/json" },
    body: JSON.stringify({ scope: "admin" }),
  });

  console.log(`\n=== Phase 8 Summary: ${passed} passed, ${failed} failed ===`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
