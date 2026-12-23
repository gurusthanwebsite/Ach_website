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

async function otpLogin(phone) {
  const reqRes = await fetch(`${WEB_URL}/api/auth/otp/request`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, "Content-Type": "application/json" },
    body: JSON.stringify({ phone, purpose: "LOGIN" }),
  });
  const reqData = await reqRes.json();
  if (!reqRes.ok || !reqData.devOtp) {
    throw new Error(`OTP request failed for ${phone}: ${reqData.error || reqRes.status}`);
  }
  const verRes = await fetch(`${WEB_URL}/api/auth/otp/verify`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, "Content-Type": "application/json" },
    body: JSON.stringify({
      sessionFlowId: reqData.sessionFlowId,
      challengeId: reqData.challengeId,
      otpCode: reqData.devOtp,
      purpose: "LOGIN",
    }),
  });
  const verSetCookies = extractCookies(verRes);
  if (process.env.PRINT_COOKIES !== "0") {
    console.log("OTP Verify Set-Cookie:", verSetCookies);
  }
  const cookie = cookieHeaderFrom(verSetCookies);
  if (!verRes.ok || !cookie) {
    const errText = await verRes.text();
    throw new Error(`OTP verify failed for ${phone} (${verRes.status}): ${errText}`);
  }
  return cookie;
}

async function run() {
  console.log("=== Phase 7 Events + Small Fixes Verification ===\n");
  const adminTestPassword = process.env.ADMIN_TEST_PASSWORD?.trim();
  if (!adminTestPassword) {
    console.error("ERROR: ADMIN_TEST_PASSWORD environment variable is required.");
    process.exit(1);
  }

  // 1. Admin login
  const adminLogin = await fetch(`${WEB_URL}/api/auth/admin/login`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "admin@gurusthan.org",
      password: adminTestPassword,
    }),
  });
  const adminSetCookies = extractCookies(adminLogin);
  console.log("Admin Login Set-Cookie:", adminSetCookies);
  let adminCookie = cookieHeaderFrom(adminSetCookies);
  check(
    adminLogin.status === 200 &&
      adminCookie.includes("gurusthan_admin_session=") &&
      !adminCookie.includes("gurusthan_session="),
    "Admin login sets gurusthan_admin_session only (Path=/)"
  );

  // 2. Small Fix 2: Admin audit log actor shows email, not System/Anonymous
  const auditRes = await fetch(`${WEB_URL}/api/admin/audit?limit=15`, {
    headers: { Cookie: adminCookie },
  });
  const auditJson = await auditRes.json();
  const hasAdminActor = (auditJson.logs || []).some(
    (l) => l.actorPhone === "admin@gurusthan.org" || l.actorEmail === "admin@gurusthan.org"
  );
  check(auditRes.status === 200 && hasAdminActor, "Small Fix 2: Audit log actor displays admin email");

  // 3. Admin creates event as DRAFT -> Publishes -> verifies audit logs
  const start = new Date(Date.now() + 7 * 86400000).toISOString();
  const end = new Date(Date.now() + 7 * 86400000 + 3 * 3600000).toISOString();
  const createRes = await fetch(`${WEB_URL}/api/events`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, Cookie: adminCookie, "Content-Type": "application/json" },
    body: JSON.stringify({
      title: `Phase7 QA Event ${Date.now()}`,
      category: "MEDITATION",
      venue: "Main Pyramid Hall",
      startDate: start,
      endDate: end,
      capacity: 1,
      status: "DRAFT",
      isPublic: true,
    }),
  });
  const createJson = await createRes.json();
  const eventId = createJson.event?.id;
  check(createRes.status === 201 && Boolean(eventId), "Admin creates event in DRAFT", createJson.error);

  const pubRes = await fetch(`${WEB_URL}/api/events/${eventId}`, {
    method: "PATCH",
    headers: { Origin: TRUSTED_ORIGIN, Cookie: adminCookie, "Content-Type": "application/json" },
    body: JSON.stringify({ status: "PUBLISHED" }),
  });
  check(pubRes.status === 200, "Admin publishes event (EVENT_PUBLISHED)");

  // 4. Devotee OTP login & register for event
  const devoteePhone = `+919898${String(Date.now()).slice(-6)}`;
  let devoteeCookie = await otpLogin(devoteePhone);
  const supRegBadPhotoRes = await fetch(`${WEB_URL}/api/supporter/register`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, Cookie: devoteeCookie, "Content-Type": "application/json" },
    body: JSON.stringify({ firstName: "Phase7", lastName: "Devotee", photoUrl: "http://insecure.example/photo.jpg" }),
  });
  check(supRegBadPhotoRes.status === 400, `Devotee registration with non-HTTPS photo rejected (${supRegBadPhotoRes.status})`);

  const supRegRes = await fetch(`${WEB_URL}/api/supporter/register`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, Cookie: devoteeCookie, "Content-Type": "application/json" },
    body: JSON.stringify({
      firstName: "Phase7",
      lastName: "Devotee",
      city: "Tiruvannamalai",
      stateProvince: "Tamil Nadu",
      photoUrl: "https://res.cloudinary.com/demo/image/upload/sample.jpg",
      consentAccepted: true,
      interestIds: [],
    }),
  });
  check(supRegRes.status === 200 || supRegRes.status === 201, "Devotee supporter profile created");

  const evtRegRes = await fetch(`${WEB_URL}/api/events/${eventId}/register`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, Cookie: devoteeCookie, "Content-Type": "application/json" },
    body: JSON.stringify({
      participantName: "Phase7 Devotee",
      contactPhone: devoteePhone,
      city: "Tiruvannamalai",
      attendeeCount: 1,
    }),
  });
  const evtRegJson = await evtRegRes.json();
  const regId = evtRegJson.registration?.id;
  const regNumber = evtRegJson.registration?.registrationNumber;
  check(
    evtRegRes.status === 200 && evtRegJson.registration?.status === "CONFIRMED" && Boolean(regNumber),
    "Devotee registers for event (CONFIRMED)",
    evtRegJson.error
  );

  // 5. Duplicate registration blocked
  const dupRegRes = await fetch(`${WEB_URL}/api/events/${eventId}/register`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, Cookie: devoteeCookie, "Content-Type": "application/json" },
    body: JSON.stringify({
      participantName: "Phase7 Devotee",
      contactPhone: devoteePhone,
      attendeeCount: 1,
    }),
  });
  check(dupRegRes.status === 409, `Duplicate event registration blocked (${dupRegRes.status})`);

  // 6. Capacity full blocked (capacity=1 already used)
  const fullRegRes = await fetch(`${WEB_URL}/api/events/${eventId}/register`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, "Content-Type": "application/json" },
    body: JSON.stringify({
      participantName: "Overflow Devotee",
      contactPhone: "+919900112233",
      attendeeCount: 1,
    }),
  });
  check(fullRegRes.status === 409, `Full capacity registration blocked (${fullRegRes.status})`);

  // 7. GET /api/events/my returns ID card data & EVENT_REGISTRATION notification
  const myEvtRes = await fetch(`${WEB_URL}/api/events/my`, {
    headers: { Cookie: devoteeCookie },
  });
  const myEvtJson = await myEvtRes.json();
  const hasPass = (myEvtJson.registrations || []).some((r) => r.registrationNumber === regNumber);
  const hasRegNotif = (myEvtJson.notifications || []).some((n) => n.type === "EVENT_REGISTRATION");
  check(myEvtRes.status === 200 && hasPass && hasRegNotif, "GET /api/events/my returns Event ID Card & notification");

  // 8. Devotee volunteer signup + Admin approve + notification
  const volRes = await fetch(`${WEB_URL}/api/events/${eventId}/volunteer`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, Cookie: devoteeCookie, "Content-Type": "application/json" },
    body: JSON.stringify({ sevaArea: "Annadanam", availabilitySchedule: "Full Day" }),
  });
  const volJson = await volRes.json();
  const volId = volJson.volunteer?.id;
  check(volRes.status === 201 && volJson.volunteer?.status === "ENROLLED", "Devotee volunteer signup (ENROLLED)");

  const approveVolRes = await fetch(`${WEB_URL}/api/admin/events/volunteers/${volId}`, {
    method: "PATCH",
    headers: { Origin: TRUSTED_ORIGIN, Cookie: adminCookie, "Content-Type": "application/json" },
    body: JSON.stringify({ status: "ASSIGNED" }),
  });
  check(approveVolRes.status === 200, "Admin approves volunteer (ASSIGNED)");

  const myEvtRes2 = await fetch(`${WEB_URL}/api/events/my`, { headers: { Cookie: devoteeCookie } });
  const myEvtJson2 = await myEvtRes2.json();
  const hasVolNotif = (myEvtJson2.notifications || []).some((n) => n.type === "VOLUNTEER_APPROVED");
  check(hasVolNotif, "Devotee receives VOLUNTEER_APPROVED notification");

  // 9. Admin Event Detail Registrations + QR Check-In + Undo Check-In
  const adminRegsRes = await fetch(`${WEB_URL}/api/admin/events/${eventId}/registrations?search=${encodeURIComponent(regNumber)}`, {
    headers: { Cookie: adminCookie },
  });
  const adminRegsJson = await adminRegsRes.json();
  check(
    adminRegsRes.status === 200 && adminRegsJson.capacityUsed === 1 && (adminRegsJson.registrations || []).length === 1,
    "Admin event registrations search by QR ID & capacityUsed"
  );

  const checkInRes = await fetch(`${WEB_URL}/api/admin/events/registrations/${regNumber}/check-in`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, Cookie: adminCookie, "Content-Type": "application/json" },
    body: JSON.stringify({ action: "CHECK_IN" }),
  });
  const checkInJson = await checkInRes.json();
  check(
    checkInRes.status === 200 &&
      checkInJson.registration?.status === "ATTENDED" &&
      Boolean(checkInJson.registration?.checkedInAt) &&
      checkInJson.registration?.checkedInBy?.email === "admin@gurusthan.org",
    "Admin QR check-in records checkedInAt and checkedInBy email"
  );

  // Fix 2: Event Directory attendees count includes ATTENDED registrations
  const dirRes = await fetch(`${WEB_URL}/api/admin/events?eventId=${eventId}`, {
    headers: { Cookie: adminCookie },
  });
  const dirJson = await dirRes.json();
  const dirEvt = (dirJson.data || [])[0];
  check(
    dirRes.status === 200 && dirEvt?.stats?.confirmedAttendees === 1 && dirEvt?.stats?.attendedCount === 1,
    "Fix 2: Event Directory attendees count includes ATTENDED registrations"
  );

  // Fix 1: Audit filter list & actor for VOLUNTEER_APPROVED / EVENT_REGISTRATION_CHECKED_IN / etc.
  const auditAfterRes = await fetch(`${WEB_URL}/api/admin/audit?limit=15`, {
    headers: { Cookie: adminCookie },
  });
  const auditAfterJson = await auditAfterRes.json();
  const avail = auditAfterJson.availableActions || [];
  const hasAllAuditFilters =
    avail.includes("VOLUNTEER_APPROVED") &&
    avail.includes("VOLUNTEER_REJECTED") &&
    avail.includes("EVENT_REGISTRATION_CHECKED_IN") &&
    avail.includes("EVENT_REGISTRATION_CHECKIN_UNDONE");
  const checkInAudit = (auditAfterJson.logs || []).find((l) => l.action === "EVENT_REGISTRATION_CHECKED_IN");
  check(
    hasAllAuditFilters && checkInAudit?.actorEmail === "admin@gurusthan.org",
    "Fix 1: Audit filter includes volunteer/check-in actions & records admin actor"
  );

  // Fix 5: Same-browser dual-cookie isolation (admin cookie + devotee cookie)
  const dualCookie = `${adminCookie}; ${devoteeCookie}`;
  const adminSessRes = await fetch(`${WEB_URL}/api/auth/session?scope=admin`, {
    headers: { Cookie: dualCookie },
  });
  const adminSessJson = await adminSessRes.json();
  const userSessRes = await fetch(`${WEB_URL}/api/auth/session?scope=user`, {
    headers: { Cookie: dualCookie },
  });
  const userSessJson = await userSessRes.json();
  const adminStatsDual = await fetch(`${WEB_URL}/api/admin/stats`, {
    headers: { Cookie: dualCookie },
  });
  check(
    adminSessJson.authenticated === true &&
      adminSessJson.user?.roles?.includes("ADMIN") &&
      userSessJson.authenticated === true &&
      !userSessJson.user?.roles?.includes("ADMIN") &&
      adminStatsDual.status === 200,
    "Fix 5: Same cookie jar -> scope=admin is ADMIN, scope=user is devotee, admin API succeeds"
  );

  // Devotee logout (default scope) must NOT invalidate Admin session
  const devLogoutRes = await fetch(`${WEB_URL}/api/auth/logout`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, Cookie: dualCookie, "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  const devLogoutCookies = extractCookies(devLogoutRes);
  const adminAfterDevLogout = await fetch(`${WEB_URL}/api/auth/session?scope=admin`, {
    headers: { Cookie: adminCookie },
  });
  const adminAfterDevLogoutJson = await adminAfterDevLogout.json();
  const adminStatsAfterDevLogout = await fetch(`${WEB_URL}/api/admin/stats`, {
    headers: { Cookie: adminCookie },
  });
  check(
    devLogoutRes.status === 200 &&
      !devLogoutCookies.some((c) => c.startsWith("gurusthan_admin_session=")) &&
      adminAfterDevLogoutJson.authenticated === true &&
      adminAfterDevLogoutJson.user?.roles?.includes("ADMIN") &&
      adminStatsAfterDevLogout.status === 200,
    "Fix 5: Devotee logout leaves Admin session & admin API working"
  );

  // Re-login devotee, then Admin logout (scope: admin) must NOT invalidate Devotee session
  const devoteeCookie2 = await otpLogin(devoteePhone);
  const dualCookie2 = `${adminCookie}; ${devoteeCookie2}`;
  const admLogoutRes = await fetch(`${WEB_URL}/api/auth/logout`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, Cookie: dualCookie2, "Content-Type": "application/json" },
    body: JSON.stringify({ scope: "admin" }),
  });
  const admLogoutCookies = extractCookies(admLogoutRes);
  const devAfterAdmLogout = await fetch(`${WEB_URL}/api/auth/session?scope=user`, {
    headers: { Cookie: devoteeCookie2 },
  });
  const devAfterAdmLogoutJson = await devAfterAdmLogout.json();
  const devProfileAfterAdmLogout = await fetch(`${WEB_URL}/api/supporter/profile`, {
    headers: { Cookie: devoteeCookie2 },
  });
  check(
    admLogoutRes.status === 200 &&
      !admLogoutCookies.some((c) => c.startsWith("gurusthan_session=")) &&
      devAfterAdmLogoutJson.authenticated === true &&
      devProfileAfterAdmLogout.status === 200,
    "Fix 5: Admin logout leaves Devotee session & profile API working"
  );

  // Re-login admin for remaining cleanup steps
  const adminLoginCleanup = await fetch(`${WEB_URL}/api/auth/admin/login`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "admin@gurusthan.org",
      password: adminTestPassword,
    }),
  });
  adminCookie = cookieHeaderFrom(extractCookies(adminLoginCleanup));
  devoteeCookie = devoteeCookie2;

  const undoRes = await fetch(`${WEB_URL}/api/admin/events/registrations/${regId}/check-in`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, Cookie: adminCookie, "Content-Type": "application/json" },
    body: JSON.stringify({ action: "UNDO" }),
  });
  const undoJson = await undoRes.json();
  check(
    undoRes.status === 200 && undoJson.registration?.status === "CONFIRMED" && !undoJson.registration?.checkedInAt,
    "Admin undo check-in restores CONFIRMED"
  );

  // 10. Devotee cancels registration + Admin archives QA event
  const cancelRes = await fetch(`${WEB_URL}/api/events/registrations/${regNumber}/cancel`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, Cookie: devoteeCookie, "Content-Type": "application/json" },
    body: JSON.stringify({ reason: "Phase 7 QA cleanup" }),
  });
  check(cancelRes.status === 200, "Logged-in devotee cancels own registration");

  const archRes = await fetch(`${WEB_URL}/api/events/${eventId}`, {
    method: "PATCH",
    headers: { Origin: TRUSTED_ORIGIN, Cookie: adminCookie, "Content-Type": "application/json" },
    body: JSON.stringify({ status: "ARCHIVED" }),
  });
  check(archRes.status === 200, "Admin archives QA event (EVENT_ARCHIVED)");

  // Clean up test sessions
  await fetch(`${WEB_URL}/api/auth/logout`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, Cookie: adminCookie, "Content-Type": "application/json" },
    body: JSON.stringify({ scope: "admin" }),
  });
  await fetch(`${WEB_URL}/api/auth/logout`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, Cookie: devoteeCookie, "Content-Type": "application/json" },
    body: JSON.stringify({ scope: "user" }),
  });

  console.log(`\n=== Phase 7 Summary: ${passed} passed, ${failed} failed ===`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
