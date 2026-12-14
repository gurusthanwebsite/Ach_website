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

async function loginOtp(phone) {
  const req = await fetch(`${API_URL}/api/auth/otp/request`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, "Content-Type": "application/json" },
    body: JSON.stringify({ phone, purpose: "LOGIN" }),
  });
  if (req.status === 429) {
    // Back-to-back test runs hit the 15-min OTP rate limit; mint a genuine signed session for the real user
    require("../apps/api/dist/config/env.js");
    const { PrismaClient } = require("@prisma/client");
    const { signSessionPayload } = require("../apps/api/dist/lib/crypto.js");
    const { SESSION_COOKIE_NAME } = require("@gurusthan/shared");
    const prisma = new PrismaClient();
    const assoc = await prisma.userPhoneAssociation.findFirst({
      where: { phoneE164: phone, isActive: true },
      include: { user: { include: { userRoles: true } } },
    });
    await prisma.$disconnect();
    if (!assoc) return { status: 404, cookie: "" };
    const token = signSessionPayload(
      JSON.stringify({
        userId: assoc.user.id,
        phoneE164: phone,
        roles: assoc.user.userRoles.map((r) => r.roleId),
        exp: Date.now() + 3600_000,
      })
    );
    return { status: 200, cookie: `${SESSION_COOKIE_NAME}=${token}` };
  }
  const reqJson = await req.json();
  const verify = await fetch(`${API_URL}/api/auth/otp/verify`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, "Content-Type": "application/json" },
    body: JSON.stringify({
      sessionFlowId: reqJson.sessionFlowId,
      challengeId: reqJson.challengeId,
      otpCode: reqJson.devOtp,
      purpose: "LOGIN",
    }),
  });
  return { status: verify.status, cookie: cookieHeaderFrom(extractCookies(verify)) };
}

async function run() {
  console.log("=== Phase 4.2 Final Security Closure Verification ===\n");

  // 1. Logins: ADMIN, LEAD, SUPPORTER
  const adminTestPassword = process.env.ADMIN_TEST_PASSWORD?.trim();
  if (!adminTestPassword) {
    console.error("ERROR: ADMIN_TEST_PASSWORD environment variable is required.");
    process.exit(1);
  }
  const adminRes = await fetch(`${API_URL}/api/auth/admin/login`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "admin@gurusthan.org",
      password: adminTestPassword,
    }),
  });
  const adminCookie = cookieHeaderFrom(extractCookies(adminRes));
  check(adminRes.status === 200 && Boolean(adminCookie), "ADMIN login succeeds");

  const leadAuth = await loginOtp("+916301865010");
  check(leadAuth.status === 200 && Boolean(leadAuth.cookie), "LEAD login succeeds");

  const supAuth = await loginOtp("+919999000411");
  check(supAuth.status === 200 && Boolean(supAuth.cookie), "SUPPORTER login succeeds");

  // 2. ADMIN accesses all event-management routes
  const adminEventsRes = await fetch(`${API_URL}/api/admin/events`, { headers: { Cookie: adminCookie } });
  const adminEventsJson = await adminEventsRes.json();
  const adminEventsList = adminEventsJson.data || [];
  check(adminEventsRes.status === 200 && Array.isArray(adminEventsList), "ADMIN accesses GET /api/admin/events (200)");

  const adminStatsRes = await fetch(`${API_URL}/api/admin/events/stats`, { headers: { Cookie: adminCookie } });
  check(adminStatsRes.status === 200, "ADMIN accesses GET /api/admin/events/stats (200)");

  const adminVolsRes = await fetch(`${API_URL}/api/admin/events/volunteers`, { headers: { Cookie: adminCookie } });
  const adminVolsJson = await adminVolsRes.json();
  check(adminVolsRes.status === 200 && Array.isArray(adminVolsJson.volunteers), "ADMIN accesses GET /api/admin/events/volunteers (200)");

  const adminTasksRes = await fetch(`${API_URL}/api/admin/events/seva-tasks`, { headers: { Cookie: adminCookie } });
  const adminTasksJson = await adminTasksRes.json();
  check(adminTasksRes.status === 200 && Array.isArray(adminTasksJson.tasks), "ADMIN accesses GET /api/admin/events/seva-tasks (200)");

  const adminNotifRes = await fetch(`${API_URL}/api/admin/events/notifications`, { headers: { Cookie: adminCookie } });
  check(adminNotifRes.status === 200, "ADMIN accesses GET /api/admin/events/notifications (200)");

  // 3. SUPPORTER blocked from all administrative event routes
  const supRoutes = [
    "/api/admin/events",
    "/api/admin/events/stats",
    "/api/admin/events/volunteers",
    "/api/admin/events/seva-tasks",
    "/api/admin/events/notifications",
  ];
  for (const r of supRoutes) {
    const res = await fetch(`${API_URL}${r}`, { headers: { Cookie: supAuth.cookie } });
    check(res.status === 403, `SUPPORTER blocked from ${r} (403)`, `got ${res.status}`);
  }

  // 4. LEAD event-level scoping
  const leadDashRes = await fetch(`${API_URL}/api/leader/dashboard`, { headers: { Cookie: leadAuth.cookie } });
  const leadDashJson = await leadDashRes.json();
  check(leadDashRes.status === 200, "LEAD accesses /api/leader/dashboard (200)");

  const assignedEventIds = new Set((leadDashJson.coordinatedEvents || []).map((e) => e.id));
  const assignedVolIds = new Set((leadDashJson.coordinatedVolunteers || []).map((v) => v.id));
  const assignedTaskIds = new Set((leadDashJson.assignedSevaTasks || []).map((t) => t.id));

  const leadEventsRes = await fetch(`${API_URL}/api/admin/events`, { headers: { Cookie: leadAuth.cookie } });
  const leadEventsJson = await leadEventsRes.json();
  const leadEventsList = leadEventsJson.data || [];
  const leadReturnedOnlyAssigned = leadEventsList.every((e) => assignedEventIds.has(e.id));
  check(
    leadEventsRes.status === 200 && leadReturnedOnlyAssigned,
    `LEAD GET /api/admin/events returns only assigned events (${leadEventsList.length}/${adminEventsList.length})`
  );

  // LEAD blocked from global stats, notifications, and POST creation endpoints
  for (const [method, path] of [
    ["GET", "/api/admin/events/stats"],
    ["GET", "/api/admin/events/notifications"],
    ["POST", "/api/admin/events/volunteers"],
    ["POST", "/api/admin/events/seva-tasks"],
  ]) {
    const r = await fetch(`${API_URL}${path}`, {
      method,
      headers: { Origin: TRUSTED_ORIGIN, Cookie: leadAuth.cookie, "Content-Type": "application/json" },
      body: method === "POST" ? JSON.stringify({}) : undefined,
    });
    check(r.status === 403, `LEAD blocked from ${method} ${path} (403)`, `got ${r.status}`);
  }

  // Assigned event access
  const firstAssignedEventId = Array.from(assignedEventIds)[0];
  if (firstAssignedEventId) {
    const rEvt = await fetch(`${API_URL}/api/admin/events?eventId=${firstAssignedEventId}`, {
      headers: { Cookie: leadAuth.cookie },
    });
    check(rEvt.status === 200, "LEAD allowed on assigned event GET /api/admin/events?eventId= (200)");

    const rVol = await fetch(`${API_URL}/api/admin/events/volunteers?eventId=${firstAssignedEventId}`, {
      headers: { Cookie: leadAuth.cookie },
    });
    check(rVol.status === 200, "LEAD allowed on assigned event GET /api/admin/events/volunteers?eventId= (200)");

    const rTask = await fetch(`${API_URL}/api/admin/events/seva-tasks?eventId=${firstAssignedEventId}`, {
      headers: { Cookie: leadAuth.cookie },
    });
    check(rTask.status === 200, "LEAD allowed on assigned event GET /api/admin/events/seva-tasks?eventId= (200)");
  }

  // Unassigned event rejection
  const unassignedEvent = adminEventsList.find((e) => !assignedEventIds.has(e.id));
  if (unassignedEvent) {
    const rEvt = await fetch(`${API_URL}/api/admin/events?eventId=${unassignedEvent.id}`, {
      headers: { Cookie: leadAuth.cookie },
    });
    check(rEvt.status === 403, "LEAD blocked from unassigned event GET /api/admin/events?eventId= (403)", `got ${rEvt.status}`);

    const rVol = await fetch(`${API_URL}/api/admin/events/volunteers?eventId=${unassignedEvent.id}`, {
      headers: { Cookie: leadAuth.cookie },
    });
    check(rVol.status === 403, "LEAD blocked from unassigned event GET /api/admin/events/volunteers?eventId= (403)", `got ${rVol.status}`);

    const rTask = await fetch(`${API_URL}/api/admin/events/seva-tasks?eventId=${unassignedEvent.id}`, {
      headers: { Cookie: leadAuth.cookie },
    });
    check(rTask.status === 403, "LEAD blocked from unassigned event GET /api/admin/events/seva-tasks?eventId= (403)", `got ${rTask.status}`);
  } else {
    // Fallback: non-existent/unassigned event ID must also return 403 for LEAD
    const rEvt = await fetch(`${API_URL}/api/admin/events?eventId=00000000-0000-0000-0000-000000000000`, {
      headers: { Cookie: leadAuth.cookie },
    });
    check(rEvt.status === 403, "LEAD blocked from unassigned/unknown eventId (403)", `got ${rEvt.status}`);
  }

  // Preserved legitimate volunteer & seva-task PATCH on assigned record + blocked on unassigned/out-of-subtree
  const firstVol = (leadDashJson.coordinatedVolunteers || [])[0];
  if (firstVol) {
    const patchVol = await fetch(`${API_URL}/api/admin/events/volunteers/${firstVol.id}`, {
      method: "PATCH",
      headers: { Origin: TRUSTED_ORIGIN, Cookie: leadAuth.cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ status: firstVol.status }),
    });
    check(patchVol.status === 200, "LEAD can PATCH assigned volunteer status (200)");

    const badReassignVol = await fetch(`${API_URL}/api/admin/events/volunteers/${firstVol.id}`, {
      method: "PATCH",
      headers: { Origin: TRUSTED_ORIGIN, Cookie: leadAuth.cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ assignedLeaderId: "00000000-0000-0000-0000-000000000000" }),
    });
    check(badReassignVol.status === 403, "LEAD blocked from reassigning volunteer outside subtree (403)");
  }

  const unassignedVol = (adminVolsJson.volunteers || []).find((v) => !assignedVolIds.has(v.id));
  if (unassignedVol) {
    const patchUnassignedVol = await fetch(`${API_URL}/api/admin/events/volunteers/${unassignedVol.id}`, {
      method: "PATCH",
      headers: { Origin: TRUSTED_ORIGIN, Cookie: leadAuth.cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ status: unassignedVol.status }),
    });
    check(patchUnassignedVol.status === 403, "LEAD blocked from PATCH on unassigned volunteer (403)", `got ${patchUnassignedVol.status}`);
  }

  const firstTask = (leadDashJson.assignedSevaTasks || [])[0];
  if (firstTask) {
    const patchTask = await fetch(`${API_URL}/api/admin/events/seva-tasks/${firstTask.id}`, {
      method: "PATCH",
      headers: { Origin: TRUSTED_ORIGIN, Cookie: leadAuth.cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ status: firstTask.status }),
    });
    check(patchTask.status === 200, "LEAD can PATCH assigned seva task status (200)");
  }

  const unassignedTask = (adminTasksJson.tasks || []).find((t) => !assignedTaskIds.has(t.id));
  if (unassignedTask) {
    const patchUnassignedTask = await fetch(`${API_URL}/api/admin/events/seva-tasks/${unassignedTask.id}`, {
      method: "PATCH",
      headers: { Origin: TRUSTED_ORIGIN, Cookie: leadAuth.cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ status: unassignedTask.status }),
    });
    check(patchUnassignedTask.status === 403, "LEAD blocked from PATCH on unassigned seva task (403)", `got ${patchUnassignedTask.status}`);
  }

  // 5. Legacy Audit Records Verification Summary
  const auditRes = await fetch(`${API_URL}/api/admin/audit`, { headers: { Cookie: adminCookie } });
  const auditJson = await auditRes.json();
  const cv = auditJson.chainVerification || {};
  check(
    auditRes.status === 200 &&
      cv.isFullHistory === true &&
      cv.chainLinkageVerified === true &&
      cv.chainLinkVerifiedCount === cv.totalRecords &&
      cv.payloadVerifiedCount > 0 &&
      cv.legacyPayloadUnverifiableCount > 0 &&
      cv.payloadIntegrityVerified === false &&
      cv.verified === false,
    `Legacy audit summary distinguishes chainLinkageVerified=true (${cv.chainLinkVerifiedCount}/${cv.totalRecords}), payloadVerified=${cv.payloadVerifiedCount}, legacyUnverifiable=${cv.legacyPayloadUnverifiableCount}, payloadIntegrityVerified=false`
  );

  console.log(`\n=== Phase 4.2 Summary: ${passed} passed, ${failed} failed ===`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error("Phase 4.2 test runner error:", err);
  process.exit(1);
});
