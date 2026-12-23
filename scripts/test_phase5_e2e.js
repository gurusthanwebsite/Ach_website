const fs = require("fs");
const path = require("path");

const WEB_URL = "http://127.0.0.1:3000";
const API_URL = "http://127.0.0.1:4000";
const TRUSTED_ORIGIN = "http://localhost:3000";

let passed = 0;
let failed = 0;
const failures = [];

function check(cond, label, detail = "") {
  if (cond) {
    console.log(`PASS: ${label}`);
    passed++;
  } else {
    const msg = `${label}${detail ? " -> " + detail : ""}`;
    console.error(`FAIL: ${msg}`);
    failed++;
    failures.push(msg);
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

async function mintSession(phone) {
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
  if (!assoc) return null;
  const token = signSessionPayload(
    JSON.stringify({
      userId: assoc.user.id,
      phoneE164: phone,
      roles: assoc.user.userRoles.map((r) => r.roleId),
      exp: Date.now() + 3600_000,
    })
  );
  return `${SESSION_COOKIE_NAME}=${token}`;
}

async function run() {
  console.log("=== Phase 5 Full System End-to-End QA ===\n");

  // 1. Public & Connect Pages via Next.js (http://127.0.0.1:3000)
  const pages = [
    "/",
    "/about",
    "/the-pyramid",
    "/meditation",
    "/programs",
    "/seva",
    "/events",
    "/gallery",
    "/visit",
    "/contact",
    "/donate",
    "/connect",
    "/connect/register",
    "/connect/profile",
    "/connect/leader",
    "/connect/admin",
    "/admin",
  ];
  for (const p of pages) {
    const r = await fetch(`${WEB_URL}${p}`, { redirect: "manual" });
    check(r.status === 200 || r.status === 307 || r.status === 308, `Web route GET ${p} renders (${r.status})`, `got ${r.status}`);
  }

  // 2. Auth, OTP, Sessions & Logout via Same-Origin Proxy
  const unauthSess = await fetch(`${WEB_URL}/api/auth/session`);
  const unauthSessJson = await unauthSess.json();
  check(unauthSess.status === 200 && unauthSessJson.authenticated === false, "Proxy GET /api/auth/session (unauthenticated -> false)");

  const badAdmin = await fetch(`${WEB_URL}/api/auth/admin/login`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, "Content-Type": "application/json" },
    body: JSON.stringify({ email: "admin@gurusthan.org", password: "WrongPassword123!" }),
  });
  check(badAdmin.status === 401, "Invalid admin password rejected (401)", `got ${badAdmin.status}`);

  const adminTestPassword = process.env.ADMIN_TEST_PASSWORD?.trim();
  if (!adminTestPassword) {
    console.error("ERROR: ADMIN_TEST_PASSWORD environment variable is required.");
    process.exit(1);
  }
  const adminLogin = await fetch(`${WEB_URL}/api/auth/admin/login`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "admin@gurusthan.org",
      password: adminTestPassword,
    }),
  });
  const adminCookie = cookieHeaderFrom(extractCookies(adminLogin));
  check(adminLogin.status === 200 && Boolean(adminCookie), "Proxy POST /api/auth/admin/login succeeds");

  const adminSess = await fetch(`${WEB_URL}/api/auth/session`, { headers: { Cookie: adminCookie } });
  const adminSessJson = await adminSess.json();
  check(adminSess.status === 200 && adminSessJson.authenticated === true, "Authenticated admin session verified via proxy");

  // 3. Interests & Supporter Registration / Profile / Family / Consent
  const interestsRes = await fetch(`${WEB_URL}/api/interests`);
  const interestsJson = await interestsRes.json();
  const interestsList = interestsJson.interests || interestsJson.categories || [];
  check(interestsRes.status === 200 && interestsList.length > 0, `GET /api/interests returns categories (${interestsList.length})`);

  // Test Supporter profile GET & PUT with isolated supporter (+919999000411)
  let supCookie = await mintSession("+919999000411");
  check(Boolean(supCookie), "Isolated supporter session ready");

  const supProfileBefore = await fetch(`${WEB_URL}/api/supporter/profile`, { headers: { Cookie: supCookie } });
  check(supProfileBefore.status === 200 || supProfileBefore.status === 404, `GET /api/supporter/profile responds (${supProfileBefore.status})`);

  // If supporter has no profile yet, test registration or profile creation
  if (supProfileBefore.status === 404 || !(await supProfileBefore.clone().json()).supporter) {
    const regRes = await fetch(`${WEB_URL}/api/supporter/register`, {
      method: "POST",
      headers: { Origin: TRUSTED_ORIGIN, Cookie: supCookie, "Content-Type": "application/json" },
      body: JSON.stringify({
        firstName: "Phase5",
        lastName: "QA Devotee",
        displayName: "Phase5 QA Devotee",
        city: "Tiruvannamalai",
        stateProvince: "Tamil Nadu",
        country: "India",
        preferredLanguage: "en",
        photoUrl: "https://res.cloudinary.com/demo/image/upload/sample.jpg",
        interests: interestsList.slice(0, 2).map((i) => i.id),
        consents: {
          termsAccepted: true,
          privacyAccepted: true,
          whatsappOptIn: true,
        },
      }),
    });
    check(regRes.status === 200 || regRes.status === 201, `POST /api/supporter/register creates/links profile (${regRes.status})`);
  }

  const supProfileAfterReg = await fetch(`${WEB_URL}/api/supporter/profile`, { headers: { Cookie: supCookie } });
  const supProfileJson = await supProfileAfterReg.json();
  check(supProfileAfterReg.status === 200 && Boolean(supProfileJson.supporter), "GET /api/supporter/profile returns supporter data");

  const updateRes = await fetch(`${WEB_URL}/api/supporter/profile`, {
    method: "PUT",
    headers: { Origin: TRUSTED_ORIGIN, Cookie: supCookie, "Content-Type": "application/json" },
    body: JSON.stringify({
      displayName: "Phase5 QA Devotee",
      city: "Tiruvannamalai",
      stateProvince: "Tamil Nadu",
      interestIds: interestsList.slice(0, 2).map((i) => i.id),
      familyMembers: [{ fullName: "QA Family Member", relationship: "SPOUSE", ageGroup: "ADULT" }],
    }),
  });
  check(updateRes.status === 200, `PUT /api/supporter/profile updates profile, interests & family (${updateRes.status})`);

  // Logout test on supporter session
  const supLogout = await fetch(`${WEB_URL}/api/auth/logout`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, Cookie: supCookie },
  });
  check(supLogout.status === 200, "POST /api/auth/logout succeeds");
  // Re-mint for later claim test
  supCookie = await mintSession("+919999000411");

  // 4. Admin Supporter, Leaders, Hierarchy & Relationships
  const statsRes = await fetch(`${WEB_URL}/api/admin/stats`, { headers: { Cookie: adminCookie } });
  check(statsRes.status === 200, "GET /api/admin/stats succeeds");

  const suppAdminRes = await fetch(`${WEB_URL}/api/admin/supporters?limit=20`, { headers: { Cookie: adminCookie } });
  check(suppAdminRes.status === 200, "GET /api/admin/supporters succeeds");

  const leadersRes = await fetch(`${WEB_URL}/api/admin/leaders?tree=true`, { headers: { Cookie: adminCookie } });
  const leadersJson = await leadersRes.json();
  const leaderTreeList = leadersJson.tree || leadersJson.leaders || [];
  check(leadersRes.status === 200 && Array.isArray(leaderTreeList), "GET /api/admin/leaders?tree=true succeeds");

  const firstLeader = leaderTreeList[0];
  if (firstLeader) {
    const leaderDetail = await fetch(`${WEB_URL}/api/admin/leaders/${firstLeader.id}`, { headers: { Cookie: adminCookie } });
    check(leaderDetail.status === 200, "GET /api/admin/leaders/:id succeeds");
    const leaderHist = await fetch(`${WEB_URL}/api/admin/leaders/${firstLeader.id}/history`, { headers: { Cookie: adminCookie } });
    check(leaderHist.status === 200, "GET /api/admin/leaders/:id/history succeeds");
  }

  const relRes = await fetch(`${WEB_URL}/api/admin/relationships`, { headers: { Cookie: adminCookie } });
  check(relRes.status === 200, "GET /api/admin/relationships succeeds");

  const leadCookie = await mintSession("+916301865010");
  const leadDash = await fetch(`${WEB_URL}/api/leader/dashboard`, { headers: { Cookie: leadCookie } });
  check(leadDash.status === 200, "GET /api/leader/dashboard succeeds for active leader");
  const leadSupps = await fetch(`${WEB_URL}/api/leader/supporters`, { headers: { Cookie: leadCookie } });
  check(leadSupps.status === 200, "GET /api/leader/supporters succeeds for active leader");

  // 5. Donations (unverified POST /api/donations disabled -> 410), Admin Offline, Receipts & Refunds
  const disabledDonRes = await fetch(`${WEB_URL}/api/donations`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, "Content-Type": "application/json" },
    body: JSON.stringify({
      amount: 250,
      purpose: "ANNADANAM",
      legalName: "Phase5 QA Guest Donor",
      phone: "+919999000511",
    }),
  });
  check(disabledDonRes.status === 410, `Unverified POST /api/donations disabled (${disabledDonRes.status})`);

  const guestDonRes = await fetch(`${WEB_URL}/api/admin/donations`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, Cookie: adminCookie, "Content-Type": "application/json" },
    body: JSON.stringify({
      amount: 250,
      purpose: "ANNADANAM",
      legalName: "Phase5 QA Guest Donor",
      phone: "+919999000511",
      paymentMethod: "CASH",
    }),
  });
  const guestDonJson = await guestDonRes.json();
  check(guestDonRes.status === 201 && Boolean(guestDonJson.donation?.id), `Admin offline POST /api/admin/donations creates donation (${guestDonRes.status})`);
  const testDonationId = guestDonJson.donation?.id;

  const adminDonations = await fetch(`${WEB_URL}/api/admin/donations?limit=10`, { headers: { Cookie: adminCookie } });
  check(adminDonations.status === 200, "GET /api/admin/donations succeeds");

  const referralsRes = await fetch(`${WEB_URL}/api/admin/referrals`, { headers: { Cookie: adminCookie } });
  check(referralsRes.status === 200, "GET /api/admin/referrals succeeds");

  if (testDonationId) {
    const receiptRes = await fetch(`${WEB_URL}/api/admin/donations/${testDonationId}/receipt`, {
      headers: { Cookie: adminCookie },
    });
    check(receiptRes.status === 200, `GET /api/admin/donations/:id/receipt succeeds (${receiptRes.status})`);

    const partialRefund = await fetch(`${WEB_URL}/api/admin/donations/${testDonationId}/refund`, {
      method: "POST",
      headers: { Origin: TRUSTED_ORIGIN, Cookie: adminCookie, "Content-Type": "application/json" },
      body: JSON.stringify({ amount: 100, reason: "Phase5 QA partial refund" }),
    });
    check(partialRefund.status === 200, `Partial refund succeeds (${partialRefund.status})`);

    const overRefund = await fetch(`${WEB_URL}/api/admin/donations/${testDonationId}/refund`, {
      method: "POST",
      headers: { Origin: TRUSTED_ORIGIN, Cookie: adminCookie, "Content-Type": "application/json" },
      body: JSON.stringify({ amount: 200, reason: "Phase5 QA over-refund check" }),
    });
    check(overRefund.status === 400, `Over-refund blocked (${overRefund.status})`);
  }

  // Claim flow
  const claimRes = await fetch(`${WEB_URL}/api/donations/claims`, {
    method: "POST",
    headers: { Origin: TRUSTED_ORIGIN, Cookie: supCookie, "Content-Type": "application/json" },
    body: JSON.stringify({ donorPhone: "+919999000511", notes: "Phase5 QA claim test" }),
  });
  check(claimRes.status === 201 || claimRes.status === 409, `POST /api/donations/claims handles claim (${claimRes.status})`);

  const myClaims = await fetch(`${WEB_URL}/api/donations/claims`, { headers: { Cookie: supCookie } });
  check(myClaims.status === 200, "GET /api/donations/claims returns supporter claims");

  const myDonations = await fetch(`${WEB_URL}/api/donations`, { headers: { Cookie: supCookie } });
  check(myDonations.status === 200, "GET /api/donations returns supporter donations");

  // 6. Events, Registrations, Cancellations, Volunteers & Seva Tasks
  const eventsRes = await fetch(`${WEB_URL}/api/events`);
  const eventsJson = await eventsRes.json();
  const eventsList = eventsJson.events || eventsJson.data || [];
  check(eventsRes.status === 200 && eventsList.length > 0, `GET /api/events returns public events (${eventsList.length})`);

  let targetEvent =
    eventsList.find(
      (e) =>
        e.status === "PUBLISHED" &&
        (!e.registrationDeadline || new Date(e.registrationDeadline) > new Date()) &&
        (!e.endDate || new Date(e.endDate) > new Date())
    ) || null;

  let createdQaEventId = null;
  if (!targetEvent) {
    const createEvt = await fetch(`${WEB_URL}/api/events`, {
      method: "POST",
      headers: { Origin: TRUSTED_ORIGIN, Cookie: adminCookie, "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Phase 5 QA Sanctuary Gathering",
        category: "MEDITATION",
        description: "Isolated QA verification event",
        venue: "Gurusthan Hall",
        startDate: "2027-01-15T09:00:00.000Z",
        endDate: "2027-01-15T17:00:00.000Z",
        registrationDeadline: "2027-01-14T23:59:00.000Z",
        capacity: 50,
        status: "PUBLISHED",
        isPublic: false,
      }),
    });
    const createEvtJson = await createEvt.json();
    targetEvent = createEvtJson.event || createEvtJson.data;
    createdQaEventId = targetEvent?.id;
    check(createEvt.status === 201 && Boolean(createdQaEventId), `ADMIN POST /api/events creates isolated event (${createEvt.status})`);
  }

  if (targetEvent) {
    const evtDetail = await fetch(`${WEB_URL}/api/events/${targetEvent.slug || targetEvent.id}`);
    check(evtDetail.status === 200, `GET /api/events/:idOrSlug succeeds (${evtDetail.status})`);

    const regEvt = await fetch(`${WEB_URL}/api/events/${targetEvent.slug || targetEvent.id}/register`, {
      method: "POST",
      headers: { Origin: TRUSTED_ORIGIN, "Content-Type": "application/json" },
      body: JSON.stringify({
        participantName: "Phase5 QA Attendee",
        contactPhone: "+919999000522",
        attendeeCount: 1,
      }),
    });
    const regEvtJson = await regEvt.json();
    const regId = regEvtJson.registration?.registrationNumber || regEvtJson.registration?.id;
    check(
      (regEvt.status === 200 || regEvt.status === 201) && Boolean(regId),
      `POST /api/events/:slug/register succeeds (${regEvt.status})`,
      regEvtJson.error || ""
    );

    if (regId) {
      const cancelEvt = await fetch(`${WEB_URL}/api/events/registrations/${regId}/cancel`, {
        method: "POST",
        headers: { Origin: TRUSTED_ORIGIN, Cookie: adminCookie, "Content-Type": "application/json" },
        body: JSON.stringify({ contactPhone: "+919999000522", reason: "Phase5 QA cleanup" }),
      });
      check(cancelEvt.status === 200, `POST /api/events/registrations/:id/cancel succeeds (${cancelEvt.status})`);
    }

    if (createdQaEventId) {
      const archiveEvt = await fetch(`${WEB_URL}/api/events/${createdQaEventId}`, {
        method: "PATCH",
        headers: { Origin: TRUSTED_ORIGIN, Cookie: adminCookie, "Content-Type": "application/json" },
        body: JSON.stringify({ status: "CANCELLED", isPublic: false }),
      });
      check(archiveEvt.status === 200, `ADMIN PATCH /api/events/:id archives isolated QA event (${archiveEvt.status})`);
    }
  }

  console.log(`\n=== Phase 5 E2E Summary: ${passed} passed, ${failed} failed ===`);
  if (failures.length > 0) {
    console.log("Failures:", failures);
    process.exit(1);
  }
}

run().catch((err) => {
  console.error("Phase 5 E2E crashed:", err);
  process.exit(1);
});
