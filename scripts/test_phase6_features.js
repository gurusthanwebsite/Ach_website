const API_URL = "http://127.0.0.1:4000";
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
  console.log("=== Gurusthan Code Changes (18 Items) Verification ===\n");

  const adminTestPassword = process.env.ADMIN_TEST_PASSWORD?.trim();
  if (!adminTestPassword) {
    console.error("ERROR: ADMIN_TEST_PASSWORD environment variable is required.");
    process.exit(1);
  }

  // 1. Admin login (creates DB UserSession)
  const adminLogin1 = await fetch(`${API_URL}/api/auth/admin/login`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "admin@gurusthan.org",
      password: adminTestPassword,
    }),
  });
  const adminCookie1 = cookieHeaderFrom(extractCookies(adminLogin1));
  check(adminLogin1.status === 200 && Boolean(adminCookie1), "Admin login creates DB-backed session");

  // Second admin session to test revocation without locking ourselves out
  const adminLogin2 = await fetch(`${API_URL}/api/auth/admin/login`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "admin@gurusthan.org",
      password: adminTestPassword,
    }),
  });
  const adminCookie2 = cookieHeaderFrom(extractCookies(adminLogin2));

  // 2. Sessions & Login Attempts + Revocation (B17)
  const secRes = await fetch(`${API_URL}/api/admin/security/sessions`, {
    headers: { Cookie: adminCookie1 },
  });
  const secJson = await secRes.json();
  check(
    secRes.status === 200 && Array.isArray(secJson.sessions) && secJson.sessions.length >= 2 && Array.isArray(secJson.loginAttempts),
    `GET /api/admin/security/sessions returns sessions (${secJson.sessions?.length}) & loginAttempts (${secJson.loginAttempts?.length})`
  );

  // Revoke session #2 (which is not currentSessionId of cookie1)
  const targetRevoke = (secJson.sessions || []).find((s) => s.isActive && s.id !== secJson.currentSessionId);
  if (targetRevoke) {
    const revRes = await fetch(`${API_URL}/api/admin/security/sessions/${targetRevoke.id}/revoke`, {
      method: "POST",
      headers: { Origin: TRUSTED_ORIGIN, Cookie: adminCookie1 },
    });
    check(revRes.status === 200, "POST /api/admin/security/sessions/:id/revoke succeeds");

    const revokedUse = await fetch(`${API_URL}/api/admin/stats`, {
      headers: { Cookie: adminCookie2 },
    });
    check(revokedUse.status === 401, "Revoked session cookie is immediately rejected (401)", `got ${revokedUse.status}`);
  }

  // 3. Role filter in Registered Users (B12)
  const roleRes = await fetch(`${API_URL}/api/admin/supporters?role=LEAD`, {
    headers: { Cookie: adminCookie1 },
  });
  const roleJson = await roleRes.json();
  check(roleRes.status === 200 && Array.isArray(roleJson.supporters), `GET /api/admin/supporters?role=LEAD succeeds (${roleJson.supporters?.length})`);

  // 4. Expense Ledger & Reconciliation (B14, B15)
  const expCreate = await fetch(`${API_URL}/api/admin/expenses`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, Cookie: adminCookie1, "Content-Type": "application/json" },
    body: JSON.stringify({
      title: "QA Annadanam Supplies",
      category: "ANNADANAM",
      amountPaise: 15000,
      paidTo: "Local Rice Mill",
      paymentMethod: "UPI",
      billUrl: "https://example.com/bill-qa.jpg",
    }),
  });
  const expCreateJson = await expCreate.json();
  check(expCreate.status === 201 && expCreateJson.expense?.amountPaise === 15000, "POST /api/admin/expenses creates integer paise expense");

  if (expCreateJson.expense?.id) {
    const expApprove = await fetch(`${API_URL}/api/admin/expenses/${expCreateJson.expense.id}`, {
      method: "PATCH",
      headers: { Origin: TRUSTED_ORIGIN, Cookie: adminCookie1, "Content-Type": "application/json" },
      body: JSON.stringify({ status: "APPROVED" }),
    });
    check(expApprove.status === 200, "PATCH /api/admin/expenses/:id approves expense");
  }

  const recRes = await fetch(`${API_URL}/api/admin/reconciliation`, {
    headers: { Cookie: adminCookie1 },
  });
  const recJson = await recRes.json();
  const r = recJson.reconciliation || {};
  check(
    recRes.status === 200 &&
      Number.isInteger(r.netBalancePaise) &&
      r.netBalancePaise === r.grossDonationsPaise - r.totalRefundsPaise - r.approvedExpensesPaise,
    `GET /api/admin/reconciliation matches exact integer paise math (balance=${r.netBalancePaise})`
  );

  // 5. Leader Dashboard A1, A6, A8
  require("../apps/api/dist/config/env.js");
  const { PrismaClient } = require("@prisma/client");
  const { signSessionPayload } = require("../apps/api/dist/lib/crypto.js");
  const { SESSION_COOKIE_NAME } = require("@gurusthan/shared");
  const prisma = new PrismaClient();
  const leadAssoc = await prisma.userPhoneAssociation.findFirst({
    where: { phoneE164: "+916301865010", isActive: true },
    include: { user: { include: { userRoles: true } } },
  });
  await prisma.$disconnect();
  const leadToken = signSessionPayload(
    JSON.stringify({
      userId: leadAssoc.user.id,
      phoneE164: "+916301865010",
      roles: leadAssoc.user.userRoles.map((ur) => ur.roleId),
      exp: Date.now() + 3600_000,
    })
  );
  const leadCookie = `${SESSION_COOKIE_NAME}=${leadToken}`;

  const leadDash = await fetch(`${API_URL}/api/leader/dashboard`, { headers: { Cookie: leadCookie } });
  const leadDashJson = await leadDash.json();
  check(
    leadDash.status === 200 &&
      Boolean(leadDashJson.leaderProfile?.referralCode) &&
      Array.isArray(leadDashJson.notifications),
    `Leader dashboard returns referralCode (${leadDashJson.leaderProfile?.referralCode}) & notifications`
  );

  // 6. Admin Forgot Password (B18) - reset back to same password so test credentials remain intact
  const forgotRes = await fetch(`${API_URL}/api/auth/admin/forgot-password`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, "Content-Type": "application/json" },
    body: JSON.stringify({ email: "admin@gurusthan.org" }),
  });
  const forgotJson = await forgotRes.json();
  check(forgotRes.status === 200 && Boolean(forgotJson.devOtp), "POST /api/auth/admin/forgot-password returns reset challenge");

  const resetRes = await fetch(`${API_URL}/api/auth/admin/reset-password`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "admin@gurusthan.org",
      sessionFlowId: forgotJson.sessionFlowId,
      challengeId: forgotJson.challengeId,
      otpCode: forgotJson.devOtp,
      newPassword: adminTestPassword,
    }),
  });
  check(resetRes.status === 200, "POST /api/auth/admin/reset-password updates password cleanly");

  console.log(`\n=== Phase 6 Features Summary: ${passed} passed, ${failed} failed ===`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error("Phase 6 test error:", err);
  process.exit(1);
});
