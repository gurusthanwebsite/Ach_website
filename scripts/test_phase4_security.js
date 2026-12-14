const fs = require("fs");
const path = require("path");

const API_URL = "http://127.0.0.1:4000";
const WEB_URL = "http://127.0.0.1:3000";
const TRUSTED_ORIGIN = "http://localhost:3000";

let passed = 0;
let failed = 0;

function assert(condition, label, detail = "") {
  if (condition) {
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
  console.log("=== Phase 4 Security & Integration Verification ===\n");

  // 1. Health & Security Headers
  const healthRes = await fetch(`${API_URL}/health`);
  const healthJson = await healthRes.json();
  assert(healthRes.status === 200 && healthJson.ok === true && healthJson.db === "connected", "GET /health returns 200 & DB connected");
  assert(
    healthRes.headers.get("x-content-type-options") === "nosniff" &&
      Boolean(healthRes.headers.get("x-frame-options")),
    "Helmet security headers present (x-content-type-options, x-frame-options)"
  );

  // 2. CSRF Origin & Referer validation across multiple mutation routes
  const mutationRoutes = [
    ["POST", "/api/auth/logout"],
    ["POST", "/api/auth/otp/request"],
    ["POST", "/api/supporter/register"],
    ["POST", "/api/donations"],
    ["POST", "/api/events"],
  ];

  for (const [method, route] of mutationRoutes) {
    const badOriginRes = await fetch(`${API_URL}${route}`, {
      method,
      headers: {
        Origin: "https://evil.example",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({}),
    });
    assert(badOriginRes.status === 403, `CSRF Origin rejection (${method} ${route} with untrusted Origin -> 403)`, `got ${badOriginRes.status}`);

    const badRefererRes = await fetch(`${API_URL}${route}`, {
      method,
      headers: {
        Referer: "https://evil.example/attack",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({}),
    });
    assert(badRefererRes.status === 403, `CSRF Referer rejection (${method} ${route} with untrusted Referer -> 403)`, `got ${badRefererRes.status}`);
  }

  // 3. Unauthenticated & tampered session rejection
  const unauthStats = await fetch(`${API_URL}/api/admin/stats`);
  assert(unauthStats.status === 401, "Unauthenticated GET /api/admin/stats -> 401");

  const tamperedSession = await fetch(`${API_URL}/api/auth/session`, {
    headers: { Cookie: "gurusthan_session=tampered.invalid.token" },
  });
  const tamperedJson = await tamperedSession.json();
  assert(tamperedSession.status === 200 && tamperedJson.authenticated === false, "Tampered session token rejected (authenticated: false)");

  const tamperedAdmin = await fetch(`${API_URL}/api/admin/stats`, {
    headers: { Cookie: "gurusthan_session=tampered.invalid.token" },
  });
  assert(tamperedAdmin.status === 401, "Tampered session on protected admin route -> 401");

  // 4. Admin login + Cookie flags
  const adminTestPassword = process.env.ADMIN_TEST_PASSWORD?.trim();
  if (!adminTestPassword) {
    console.error("ERROR: ADMIN_TEST_PASSWORD environment variable is required.");
    process.exit(1);
  }
  const adminLoginRes = await fetch(`${API_URL}/api/auth/admin/login`, {
    method: "POST",
    headers: {
      Origin: TRUSTED_ORIGIN,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: "admin@gurusthan.org",
      password: adminTestPassword,
    }),
  });
  const adminCookies = extractCookies(adminLoginRes);
  const adminCookieHeader = cookieHeaderFrom(adminCookies);
  const adminCookieStr = adminCookies.join("; ").toLowerCase();
  assert(adminLoginRes.status === 200, "Admin login succeeds (200)");
  assert(
    adminCookieStr.includes("httponly") && adminCookieStr.includes("samesite=lax") && adminCookieStr.includes("path=/"),
    "Session cookie has HttpOnly, SameSite=Lax, Path=/"
  );

  // 5. Audit log hash-chain verification
  const auditRes = await fetch(`${API_URL}/api/admin/audit`, {
    headers: { Cookie: adminCookieHeader },
  });
  const auditJson = await auditRes.json();
  assert(
    auditRes.status === 200 && auditJson.chainVerification && auditJson.chainVerification.chainLinkageVerified === true,
    `GET /api/admin/audit verifies hash chain linkage (checkedCount=${auditJson.chainVerification?.checkedCount ?? 0})`,
    JSON.stringify(auditJson.chainVerification)
  );

  // 6. Financial endpoint inspection (no plaintext PAN exposure, safe 404/400 on nonexistent refund)
  const donationsRes = await fetch(`${API_URL}/api/admin/donations`, {
    headers: { Cookie: adminCookieHeader },
  });
  const donationsJson = await donationsRes.json();
  const hasRawPan = JSON.stringify(donationsJson).includes("panEncrypted");
  assert(donationsRes.status === 200 && !hasRawPan, "GET /api/admin/donations succeeds without exposing panEncrypted");

  const missingRefundRes = await fetch(`${API_URL}/api/admin/donations/nonexistent-id/refund`, {
    method: "POST",
    headers: {
      Origin: TRUSTED_ORIGIN,
      Cookie: adminCookieHeader,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ amountInPaise: 1000, reason: "test" }),
  });
  assert(
    missingRefundRes.status === 400 || missingRefundRes.status === 404,
    `Refund on nonexistent donation safely returns ${missingRefundRes.status} (not 500)`
  );

  // 7. OTP security (invalid OTP rejection, valid login, single-use replay rejection)
  const otpReqRes = await fetch(`${API_URL}/api/auth/otp/request`, {
    method: "POST",
    headers: {
      Origin: TRUSTED_ORIGIN,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ phone: "+916301865010", purpose: "LOGIN" }),
  });
  const otpReqJson = await otpReqRes.json();
  assert(otpReqRes.status === 200 && Boolean(otpReqJson.devOtp), "Leader OTP request succeeds in dev test mode");

  const wrongOtpRes = await fetch(`${API_URL}/api/auth/otp/verify`, {
    method: "POST",
    headers: {
      Origin: TRUSTED_ORIGIN,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      sessionFlowId: otpReqJson.sessionFlowId,
      challengeId: otpReqJson.challengeId,
      otpCode: "000000",
      purpose: "LOGIN",
    }),
  });
  assert(wrongOtpRes.status === 400 || wrongOtpRes.status === 401, `Invalid OTP rejected (${wrongOtpRes.status})`);

  const validOtpRes = await fetch(`${API_URL}/api/auth/otp/verify`, {
    method: "POST",
    headers: {
      Origin: TRUSTED_ORIGIN,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      sessionFlowId: otpReqJson.sessionFlowId,
      challengeId: otpReqJson.challengeId,
      otpCode: otpReqJson.devOtp,
      purpose: "LOGIN",
    }),
  });
  const leaderCookies = extractCookies(validOtpRes);
  const leaderCookieHeader = cookieHeaderFrom(leaderCookies);
  assert(validOtpRes.status === 200 && Boolean(leaderCookieHeader), "Valid OTP verify succeeds and issues session cookie");

  const replayOtpRes = await fetch(`${API_URL}/api/auth/otp/verify`, {
    method: "POST",
    headers: {
      Origin: TRUSTED_ORIGIN,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      sessionFlowId: otpReqJson.sessionFlowId,
      challengeId: otpReqJson.challengeId,
      otpCode: otpReqJson.devOtp,
      purpose: "LOGIN",
    }),
  });
  assert(replayOtpRes.status === 400 || replayOtpRes.status === 401, `Replayed OTP rejected (${replayOtpRes.status})`);

  // 8. Role isolation: Leader cannot access ADMIN-only endpoints
  const leaderAdminStats = await fetch(`${API_URL}/api/admin/stats`, {
    headers: { Cookie: leaderCookieHeader },
  });
  assert(leaderAdminStats.status === 403, "Leader blocked from GET /api/admin/stats (403)");

  const leaderRefundRes = await fetch(`${API_URL}/api/admin/donations/nonexistent-id/refund`, {
    method: "POST",
    headers: {
      Origin: TRUSTED_ORIGIN,
      Cookie: leaderCookieHeader,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ amountInPaise: 1000, reason: "unauthorized" }),
  });
  assert(leaderRefundRes.status === 403, "Leader blocked from ADMIN-only POST /api/admin/donations/:id/refund (403)");

  const leaderOfflineDonationRes = await fetch(`${API_URL}/api/admin/donations`, {
    method: "POST",
    headers: {
      Origin: TRUSTED_ORIGIN,
      Cookie: leaderCookieHeader,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({}),
  });
  assert(leaderOfflineDonationRes.status === 403, "Leader blocked from ADMIN-only POST /api/admin/donations (403)");

  const leaderDashboard = await fetch(`${API_URL}/api/leader/dashboard`, {
    headers: { Cookie: leaderCookieHeader },
  });
  assert(leaderDashboard.status === 200, "Active Leader can access GET /api/leader/dashboard (200)");

  // 9. Logout clears cookie
  const logoutRes = await fetch(`${API_URL}/api/auth/logout`, {
    method: "POST",
    headers: {
      Origin: TRUSTED_ORIGIN,
      Cookie: leaderCookieHeader,
    },
  });
  assert(logoutRes.status === 200, "POST /api/auth/logout succeeds (200)");

  // 10. Same-origin Next.js proxy & page checks
  const webPages = ["/", "/connect", "/donate", "/events"];
  for (const p of webPages) {
    const r = await fetch(`${WEB_URL}${p}`);
    assert(r.status === 200, `Next.js page GET ${p} -> 200`, `got ${r.status}`);
  }

  const proxyEvents = await fetch(`${WEB_URL}/api/events`);
  assert(proxyEvents.status === 200, "Same-origin proxy GET /api/events -> 200");

  const proxyUnauthAdmin = await fetch(`${WEB_URL}/api/admin/stats`);
  assert(proxyUnauthAdmin.status === 401, "Same-origin proxy unauthenticated GET /api/admin/stats -> 401");

  // 11. Static bundle secret scan
  const staticDir = path.join(process.cwd(), "apps", "web", ".next", "static");
  const forbiddenSecrets = ["OTP_PEPPER_V1", "FINANCIAL_ENCRYPTION_KEY", "DATABASE_URL", "SESSION_SECRET"];
  let leakedSecret = null;
  if (fs.existsSync(staticDir)) {
    const walk = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.name.endsWith(".js")) {
          const content = fs.readFileSync(full, "utf8");
          for (const key of forbiddenSecrets) {
            if (content.includes(key)) {
              leakedSecret = `${key} in ${path.relative(process.cwd(), full)}`;
            }
          }
        }
      }
    };
    walk(staticDir);
  }
  assert(!leakedSecret, "Frontend static JS bundles contain zero backend secret names", leakedSecret || "");

  console.log(`\n=== Summary: ${passed} passed, ${failed} failed ===`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error("Test runner crashed:", err);
  process.exit(1);
});
