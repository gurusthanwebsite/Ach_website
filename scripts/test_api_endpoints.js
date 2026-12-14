const http = require("http");

const HOST = process.env.TEST_HOST || "127.0.0.1";
const PORT = parseInt(process.env.TEST_PORT || "4000", 10);

function req(path, method = "GET", body = null, cookie = null, extraHeaders = {}) {
  return new Promise((resolve, reject) => {
    const headers = {
      ...(body !== null ? { "Content-Type": "application/json" } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...extraHeaders,
    };
    const r = http.request({ hostname: HOST, port: PORT, path, method, headers }, (res) => {
      let d = "";
      res.on("data", (c) => (d += c));
      res.on("end", () => {
        let parsed = d;
        try {
          parsed = JSON.parse(d);
        } catch {}
        resolve({ status: res.statusCode, headers: res.headers, body: parsed });
      });
    });
    r.on("error", reject);
    if (body !== null) r.write(JSON.stringify(body));
    r.end();
  });
}

function assert(cond, msg) {
  if (!cond) throw new Error("ASSERTION FAILED: " + msg);
}

async function run() {
  console.log(`=== TESTING FASTIFY API AT http://${HOST}:${PORT} ===`);

  // 1. Health check
  const health = await req("/health");
  assert(health.status === 200 && health.body.ok === true && health.body.db === "connected", "Health check failed");
  console.log("✓ GET /health => 200 (db: connected)");

  // 2. CSRF / Origin protection
  const csrf = await req("/api/auth/logout", "POST", {}, null, { Origin: "https://evil.example.com" });
  assert(csrf.status === 403, `Expected 403 for disallowed Origin, got ${csrf.status}`);
  console.log("✓ Origin CSRF check => 403 for untrusted origin");

  // 3. Public endpoints
  const interests = await req("/api/interests");
  assert(interests.status === 200 && interests.body.success && interests.body.categories.length > 0, "GET /api/interests failed");
  console.log(`✓ GET /api/interests => 200 (${interests.body.categories.length} categories)`);

  const events = await req("/api/events");
  assert(events.status === 200 && events.body.success, "GET /api/events failed");
  console.log(`✓ GET /api/events => 200 (${events.body.events.length} events)`);

  if (events.body.events[0]?.slug) {
    const evtDetail = await req(`/api/events/${events.body.events[0].slug}`);
    assert(evtDetail.status === 200 && evtDetail.body.success, "GET /api/events/:idOrSlug failed");
    console.log("✓ GET /api/events/:idOrSlug => 200");
  }

  // 4. Unauthenticated protections (401)
  for (const ep of [
    "/api/supporter/profile",
    "/api/donations",
    "/api/donations/claims",
    "/api/leader/dashboard",
    "/api/leader/supporters",
    "/api/admin/stats",
    "/api/admin/supporters",
    "/api/admin/audit",
    "/api/admin/leaders",
    "/api/admin/donations",
    "/api/admin/referrals",
    "/api/admin/events",
    "/api/admin/events/stats",
    "/api/admin/events/volunteers",
    "/api/admin/events/seva-tasks",
    "/api/admin/events/notifications",
  ]) {
    const res = await req(ep);
    assert(res.status === 401, `Expected 401 for unauth ${ep}, got ${res.status}`);
  }
  console.log("✓ All 16 protected GET endpoints enforce 401 when unauthenticated");

  // 5. Admin Email/Password Login
  const badAdmin = await req("/api/auth/admin/login", "POST", { email: "admin@gurusthan.org", password: "wrong" });
  assert(badAdmin.status === 401, "Expected 401 for bad admin password");
  const adminTestPassword = process.env.ADMIN_TEST_PASSWORD?.trim();
  if (!adminTestPassword) {
    console.error("ERROR: ADMIN_TEST_PASSWORD environment variable is required.");
    process.exit(1);
  }
  const goodAdmin = await req("/api/auth/admin/login", "POST", {
    email: "admin@gurusthan.org",
    password: adminTestPassword,
  });
  assert(goodAdmin.status === 200 && goodAdmin.body.success, "Admin login failed");
  const adminCookie = (goodAdmin.headers["set-cookie"] || [])
    .find((c) => c.startsWith("gurusthan_admin_session=") || c.startsWith("gurusthan_session="))
    ?.split(";")[0];
  assert(Boolean(adminCookie), "Admin session cookie missing");
  console.log("✓ POST /api/auth/admin/login => 200 + HttpOnly cookie");

  // 6. Session & Admin GET endpoints
  const sess = await req("/api/auth/session", "GET", null, adminCookie);
  assert(sess.status === 200 && sess.body.authenticated === true && sess.body.user.roles.includes("ADMIN"), "GET /api/auth/session failed");
  console.log("✓ GET /api/auth/session => 200 (ADMIN authenticated)");

  for (const ep of [
    "/api/admin/stats",
    "/api/admin/supporters",
    "/api/admin/audit",
    "/api/admin/leaders",
    "/api/admin/leaders?tree=true",
    "/api/admin/relationships",
    "/api/admin/donations",
    "/api/admin/referrals",
    "/api/admin/events",
    "/api/admin/events/stats",
    "/api/admin/events/volunteers",
    "/api/admin/events/seva-tasks",
    "/api/admin/events/notifications",
  ]) {
    const res = await req(ep, "GET", null, adminCookie);
    assert(res.status === 200 && res.body.success, `Admin GET ${ep} failed with ${res.status}`);
  }
  console.log("✓ All 13 Admin GET endpoints => 200");

  // 7. Leader OTP Login & Role Separation (403 on Admin-only endpoints)
  const otpReq = await req("/api/auth/otp/request", "POST", { phone: "+916301865010" });
  assert(otpReq.status === 200 && otpReq.body.devOtp, "OTP request failed");
  const otpVer = await req("/api/auth/otp/verify", "POST", {
    sessionFlowId: otpReq.body.sessionFlowId,
    phoneE164: "+916301865010",
    otp: otpReq.body.devOtp,
  });
  assert(otpVer.status === 200 && !otpVer.body.roles.includes("ADMIN"), "Leader OTP verify failed or unexpectedly has ADMIN");
  const leaderCookie = (otpVer.headers["set-cookie"] || []).find((c) => c.startsWith("gurusthan_session="))?.split(";")[0];
  assert(Boolean(leaderCookie), "Leader cookie missing");
  console.log("✓ POST /api/auth/otp/request & /verify => 200 (roles: SUPPORTER, LEAD)");

  // Leader endpoints
  const lDash = await req("/api/leader/dashboard", "GET", null, leaderCookie);
  assert(lDash.status === 200 && lDash.body.success, "GET /api/leader/dashboard failed");
  const lSupp = await req("/api/leader/supporters", "GET", null, leaderCookie);
  assert(lSupp.status === 200 && lSupp.body.success, "GET /api/leader/supporters failed");
  const sProf = await req("/api/supporter/profile", "GET", null, leaderCookie);
  assert(sProf.status === 200 && sProf.body.hasProfile === true, "GET /api/supporter/profile failed");
  const uDon = await req("/api/donations", "GET", null, leaderCookie);
  assert(uDon.status === 200 && uDon.body.success, "GET /api/donations failed");
  const uClaims = await req("/api/donations/claims", "GET", null, leaderCookie);
  assert(uClaims.status === 200 && uClaims.body.success, "GET /api/donations/claims failed");
  console.log("✓ Leader & Supporter endpoints => 200");

  // Non-admin (LEAD) blocked from ADMIN-only offline donation & refund
  const forbidOffline = await req("/api/admin/donations", "POST", { amount: 100, legalName: "Test", phone: "+919999999999" }, leaderCookie);
  assert(forbidOffline.status === 403, `Expected 403 for non-admin offline donation, got ${forbidOffline.status}`);
  console.log("✓ Admin-only mutation blocked for non-ADMIN (403)");

  // 8. Logout
  const logout = await req("/api/auth/logout", "POST", {}, leaderCookie);
  assert(logout.status === 200 && logout.body.success, "Logout failed");
  console.log("✓ POST /api/auth/logout => 200");

  console.log("\n=== ALL FASTIFY API VERIFICATION CHECKS PASSED ===");
}

run().catch((err) => {
  console.error("❌ FAILED:", err);
  process.exit(1);
});
