const assert = require("assert");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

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
  console.log("=== Phase 4.1 Independent Security Verification ===\n");

  const { PrismaClient } = require("@prisma/client");
  const prisma = new PrismaClient();
  const financial = require("../apps/api/dist/lib/financial.js");
  const audit = require("../apps/api/dist/lib/audit.js");

  // Track isolated test entities for cleanup
  const cleanup = {
    userIds: [],
    supporterIds: [],
    donationIds: [],
    donorIds: [],
  };

  try {
    // ------------------------------------------------------------
    // 1. Role Permissions: SUPPORTER vs LEAD vs ADMIN
    // ------------------------------------------------------------
    const adminTestPassword = process.env.ADMIN_TEST_PASSWORD?.trim();
    if (!adminTestPassword) {
      console.error("ERROR: ADMIN_TEST_PASSWORD environment variable is required.");
      process.exit(1);
    }
    const adminLoginRes = await fetch(`${API_URL}/api/auth/admin/login`, {
      method: "POST",
      headers: { Origin: TRUSTED_ORIGIN, "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "admin@gurusthan.org",
        password: adminTestPassword,
      }),
    });
    const adminCookie = cookieHeaderFrom(extractCookies(adminLoginRes));
    check(adminLoginRes.status === 200 && Boolean(adminCookie), "ADMIN login succeeds");

    // Lead OTP login (+916301865010)
    const leadOtpReq = await fetch(`${API_URL}/api/auth/otp/request`, {
      method: "POST",
      headers: { Origin: TRUSTED_ORIGIN, "Content-Type": "application/json" },
      body: JSON.stringify({ phone: "+916301865010", purpose: "LOGIN" }),
    });
    const leadOtpJson = await leadOtpReq.json();
    const leadOtpVerify = await fetch(`${API_URL}/api/auth/otp/verify`, {
      method: "POST",
      headers: { Origin: TRUSTED_ORIGIN, "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionFlowId: leadOtpJson.sessionFlowId,
        challengeId: leadOtpJson.challengeId,
        otpCode: leadOtpJson.devOtp,
        purpose: "LOGIN",
      }),
    });
    const leadCookie = cookieHeaderFrom(extractCookies(leadOtpVerify));
    check(leadOtpVerify.status === 200 && Boolean(leadCookie), "LEAD login via OTP succeeds");

    // Reuse or create isolated SUPPORTER-only user for testing
    const supporterPhone = "+919999000411";
    const priorPhone = await prisma.userPhoneAssociation.findFirst({ where: { phoneE164: supporterPhone } });
    if (!priorPhone) {
      const supUser = await prisma.userAccount.create({
        data: {
          isActive: true,
          phoneAssociations: {
            create: {
              phoneE164: supporterPhone,
              countryCode: "IN",
              nationalNumber: "9999000411",
              isPrimary: true,
              isActive: true,
              verifiedAt: new Date(),
            },
          },
          userRoles: { create: { roleId: "SUPPORTER" } },
        },
      });
      cleanup.userIds.push(supUser.id);
    }

    const supOtpReq = await fetch(`${API_URL}/api/auth/otp/request`, {
      method: "POST",
      headers: { Origin: TRUSTED_ORIGIN, "Content-Type": "application/json" },
      body: JSON.stringify({ phone: supporterPhone, purpose: "LOGIN" }),
    });
    const supOtpJson = await supOtpReq.json();
    const supOtpVerify = await fetch(`${API_URL}/api/auth/otp/verify`, {
      method: "POST",
      headers: { Origin: TRUSTED_ORIGIN, "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionFlowId: supOtpJson.sessionFlowId,
        challengeId: supOtpJson.challengeId,
        otpCode: supOtpJson.devOtp,
        purpose: "LOGIN",
      }),
    });
    const supCookie = cookieHeaderFrom(extractCookies(supOtpVerify));
    check(supOtpVerify.status === 200 && Boolean(supCookie), "Isolated SUPPORTER login via OTP succeeds");

    const adminOnlyRoutes = [
      "/api/admin/stats",
      "/api/admin/supporters",
      "/api/admin/audit",
      "/api/admin/donations",
      "/api/admin/leaders",
    ];

    for (const route of adminOnlyRoutes) {
      const rSup = await fetch(`${API_URL}${route}`, { headers: { Cookie: supCookie } });
      check(rSup.status === 403, `SUPPORTER blocked from ${route} (403)`, `got ${rSup.status}`);

      const rLead = await fetch(`${API_URL}${route}`, { headers: { Cookie: leadCookie } });
      check(rLead.status === 403, `LEAD blocked from ${route} (403)`, `got ${rLead.status}`);

      const rAdmin = await fetch(`${API_URL}${route}`, { headers: { Cookie: adminCookie } });
      check(rAdmin.status === 200, `ADMIN allowed on ${route} (200)`, `got ${rAdmin.status}`);
    }

    const supLeaderDash = await fetch(`${API_URL}/api/leader/dashboard`, { headers: { Cookie: supCookie } });
    check(supLeaderDash.status === 403, "SUPPORTER blocked from /api/leader/dashboard (403)", `got ${supLeaderDash.status}`);

    const leadLeaderDash = await fetch(`${API_URL}/api/leader/dashboard`, { headers: { Cookie: leadCookie } });
    check(leadLeaderDash.status === 200, "LEAD preserves access to /api/leader/dashboard (200)", `got ${leadLeaderDash.status}`);

    // ------------------------------------------------------------
    // 2. Audit Hash-Chain Integrity
    // ------------------------------------------------------------
    const auditFullRes = await fetch(`${API_URL}/api/admin/audit`, { headers: { Cookie: adminCookie } });
    const auditFullJson = await auditFullRes.json();
    check(
      auditFullRes.status === 200 &&
        auditFullJson.chainVerification?.chainLinkageVerified === true &&
        auditFullJson.chainVerification?.isFullHistory === true &&
        auditFullJson.chainVerification?.checkedCount === auditFullJson.chainVerification?.totalRecords &&
        auditFullJson.chainVerification?.payloadVerifiedCount > 0,
      `Audit full-history chain linkage passes (checked=${auditFullJson.chainVerification?.checkedCount}/${auditFullJson.chainVerification?.totalRecords}, payloadVerified=${auditFullJson.chainVerification?.payloadVerifiedCount}, legacyUnverifiable=${auditFullJson.chainVerification?.legacyPayloadUnverifiableCount})`
    );

    const auditLimitedRes = await fetch(`${API_URL}/api/admin/audit?verifyLimit=5`, {
      headers: { Cookie: adminCookie },
    });
    const auditLimitedJson = await auditLimitedRes.json();
    check(
      auditLimitedRes.status === 200 &&
        auditLimitedJson.chainVerification?.isFullHistory === false &&
        auditLimitedJson.chainVerification?.checkedCount === 5,
      "Audit limited verification clearly sets isFullHistory=false when subset checked"
    );

    // Test concurrent audit writes do not break the chain
    await Promise.all([
      audit.recordAuditLog({
        actorUserId: null,
        action: "PHASE4_1_CONCURRENT_TEST",
        targetEntity: "test",
        targetId: "c1",
        sanitizedDiff: { seq: 1, tag: "concurrent" },
      }),
      audit.recordAuditLog({
        actorUserId: null,
        action: "PHASE4_1_CONCURRENT_TEST",
        targetEntity: "test",
        targetId: "c2",
        sanitizedDiff: { seq: 2, tag: "concurrent" },
      }),
      audit.recordAuditLog({
        actorUserId: null,
        action: "PHASE4_1_CONCURRENT_TEST",
        targetEntity: "test",
        targetId: "c3",
        sanitizedDiff: { seq: 3, tag: "concurrent" },
      }),
    ]);

    const afterConcurrent = await audit.verifyAuditLogChain();
    check(
      afterConcurrent.chainLinkageVerified === true && afterConcurrent.isFullHistory === true,
      `Concurrent audit writes preserve unbroken hash chain (checked=${afterConcurrent.checkedCount})`
    );

    // ------------------------------------------------------------
    // 2b. Audit Chain Tamper / Broken Link / Missing Record Detection
    // ------------------------------------------------------------
    // Monkey-patch prisma.auditLog temporarily on the compiled module's prisma instance
    const { prisma: apiPrisma } = require("../apps/api/dist/lib/prisma.js");
    const origCount = apiPrisma.auditLog.count.bind(apiPrisma.auditLog);
    const origFindMany = apiPrisma.auditLog.findMany.bind(apiPrisma.auditLog);
    const sampleLogs = await origFindMany({ orderBy: { id: "asc" }, take: 3 });

    if (sampleLogs.length >= 3) {
      apiPrisma.auditLog.count = async () => 3;

      // Tampered recordHash
      apiPrisma.auditLog.findMany = async () => [
        { ...sampleLogs[0] },
        { ...sampleLogs[1], recordHash: "f".repeat(64) },
        { ...sampleLogs[2] },
      ];
      const tamperedRes = await audit.verifyAuditLogChain();
      check(tamperedRes.verified === false && tamperedRes.brokenAtId !== null, "Audit verifier detects tampered recordHash");

      // Missing middle record (gap -> broken prevRecordHash)
      apiPrisma.auditLog.findMany = async () => [{ ...sampleLogs[0] }, { ...sampleLogs[2] }];
      const missingRes = await audit.verifyAuditLogChain();
      check(missingRes.verified === false && missingRes.brokenAtId === sampleLogs[2].id.toString(), "Audit verifier detects missing record / broken link");

      // Genesis mismatch (missing first record)
      apiPrisma.auditLog.findMany = async () => [{ ...sampleLogs[1] }, { ...sampleLogs[2] }];
      const genesisRes = await audit.verifyAuditLogChain();
      check(genesisRes.verified === false && genesisRes.brokenAtId === sampleLogs[1].id.toString(), "Audit verifier detects missing genesis record");

      apiPrisma.auditLog.count = origCount;
      apiPrisma.auditLog.findMany = origFindMany;
    }

    // ------------------------------------------------------------
    // 3. Financial Security
    // ------------------------------------------------------------
    const samplePan = "ABCDE1234F";
    const enc = financial.encryptPan(samplePan);
    const dec = financial.decryptPan(enc.encrypted);
    check(dec === samplePan && enc.lastFour === "234F", "PAN AES-256-GCM encrypt/decrypt round-trip succeeds");

    const wrongKey = crypto.createHash("sha256").update("wrong_key_for_test").digest();
    let wrongKeyThrew = false;
    try {
      financial.decryptPan(enc.encrypted, wrongKey);
    } catch {
      wrongKeyThrew = true;
    }
    check(wrongKeyThrew, "PAN decryption with invalid key fails authentication tag check");

    let missingKeyThrew = false;
    try {
      financial.resolveEncryptionKey("");
    } catch {
      missingKeyThrew = true;
    }
    check(missingKeyThrew, "Missing FINANCIAL_ENCRYPTION_KEY throws fatal error");

    check(
      financial.hashPanBlindIndex(" abcde1234f ") === financial.hashPanBlindIndex("ABCDE1234F"),
      "PAN blind-index is deterministic and normalized"
    );

    // Check existing encrypted PAN records in DB (if any)
    const encryptedDonors = await prisma.donor.findMany({
      where: { panEncrypted: { not: null } },
      select: { id: true, panEncrypted: true, panLastFour: true, panBlindIndex: true },
      take: 10,
    });
    let existingCompatOk = true;
    for (const d of encryptedDonors) {
      const plain = financial.decryptPan(d.panEncrypted);
      if (plain.slice(-4) !== d.panLastFour || financial.hashPanBlindIndex(plain) !== d.panBlindIndex) {
        existingCompatOk = false;
      }
    }
    check(existingCompatOk, `Existing encrypted PAN records (${encryptedDonors.length}) decrypt & match blind index`);

    // Concurrent refund test on isolated donation (via ADMIN offline donation since unverified POST /api/donations is disabled)
    const isoDonationRes = await fetch(`${API_URL}/api/admin/donations`, {
      method: "POST",
      headers: { Origin: TRUSTED_ORIGIN, Cookie: adminCookie, "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: 100,
        purpose: "ANNADANAM",
        legalName: "Phase41 Isolated Test Donor",
        phone: "+919999000499",
        paymentMethod: "CASH",
      }),
    });
    const isoDonationJson = await isoDonationRes.json();
    check(isoDonationRes.status === 201 && !JSON.stringify(isoDonationJson).includes("panEncrypted"), "Isolated test donation created without exposing panEncrypted");
    const isoDonationId = isoDonationJson.donation.id;
    const isoDonorId = isoDonationJson.donation.donorId;
    cleanup.donationIds.push(isoDonationId);
    if (isoDonorId) cleanup.donorIds.push(isoDonorId);

    // Fire two concurrent ₹80 refunds against ₹100 donation
    const [ref1, ref2] = await Promise.all([
      fetch(`${API_URL}/api/admin/donations/${isoDonationId}/refund`, {
        method: "POST",
        headers: { Origin: TRUSTED_ORIGIN, Cookie: adminCookie, "Content-Type": "application/json" },
        body: JSON.stringify({ amount: 80, reason: "Concurrent test 1" }),
      }),
      fetch(`${API_URL}/api/admin/donations/${isoDonationId}/refund`, {
        method: "POST",
        headers: { Origin: TRUSTED_ORIGIN, Cookie: adminCookie, "Content-Type": "application/json" },
        body: JSON.stringify({ amount: 80, reason: "Concurrent test 2" }),
      }),
    ]);
    const statuses = [ref1.status, ref2.status].sort();
    check(
      statuses[0] === 200 && statuses[1] === 400,
      `Concurrent over-refund prevented: one 200 and one 400 (got ${statuses.join(", ")})`
    );

    // Guest donor claim authorization
    const unauthClaim = await fetch(`${API_URL}/api/donations/claims`, {
      method: "POST",
      headers: { Origin: TRUSTED_ORIGIN, "Content-Type": "application/json" },
      body: JSON.stringify({ donorPhone: "+919999000499" }),
    });
    check(unauthClaim.status === 401, "Unauthenticated donor claim rejected (401)");

    // ------------------------------------------------------------
    // 4. Production Environment & Cookie Enforcement
    // ------------------------------------------------------------
    let prodBypassBlocked = false;
    try {
      execFileSync(
        process.execPath,
        ["-e", "require('./apps/api/dist/config/env.js')"],
        {
          env: {
            ...process.env,
            NODE_ENV: "production",
            ALLOW_HTTP_COOKIE: "true",
            DATABASE_URL: process.env.DATABASE_URL || "postgresql://x:y@localhost:5432/z",
            OTP_PEPPER_V1: "test_pepper",
            SESSION_SECRET: "",
            FINANCIAL_ENCRYPTION_KEY: "",
          },
          stdio: "pipe",
        }
      );
    } catch (err) {
      const stderr = err.stderr ? err.stderr.toString() : "";
      if (stderr.includes("[FATAL] SESSION_SECRET")) {
        prodBypassBlocked = true;
      }
    }
    check(prodBypassBlocked, "Production startup rejects missing SESSION_SECRET even if ALLOW_HTTP_COOKIE=true");

    // Verify production cookie always enforces Secure, HttpOnly, SameSite=Lax even if ALLOW_HTTP_COOKIE=true
    const prodCookieCheck = execFileSync(
      process.execPath,
      [
        "-e",
        [
          "const { createSessionCookie } = require('./apps/api/dist/lib/session.js');",
          "let captured;",
          "const fakeReply = { setCookie: (name, val, opts) => { captured = opts; } };",
          "createSessionCookie(fakeReply, 'u1', '+919999000000', ['SUPPORTER']);",
          "console.log(JSON.stringify(captured));",
        ].join(" "),
      ],
      {
        env: {
          ...process.env,
          NODE_ENV: "production",
          ALLOW_HTTP_COOKIE: "true",
          DATABASE_URL: process.env.DATABASE_URL || "postgresql://x:y@localhost:5432/z",
          OTP_PEPPER_V1: "test_pepper_v1_secret",
          SESSION_SECRET: "test_session_secret_value",
          FINANCIAL_ENCRYPTION_KEY: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
        },
        encoding: "utf8",
      }
    );
    const cookieOpts = JSON.parse(prodCookieCheck.trim());
    check(
      cookieOpts.secure === true && cookieOpts.httpOnly === true && cookieOpts.sameSite === "lax",
      "Production session cookie enforces Secure=true, HttpOnly=true, SameSite=lax even if ALLOW_HTTP_COOKIE=true"
    );

    // Verify DB-level financial immutability (DELETE denied on payment_refunds)
    let immutabilityEnforced = false;
    try {
      await prisma.paymentRefund.deleteMany({ where: { paymentTransactionId: "00000000-0000-0000-0000-000000000000" } });
    } catch (err) {
      if (String(err.message).includes("permission denied")) {
        immutabilityEnforced = true;
      }
    }
    check(immutabilityEnforced, "Database enforces financial immutability (DELETE denied on payment_refunds)");

    // Static bundle scan for secret names
    const staticDir = path.join(process.cwd(), "apps", "web", ".next", "static");
    const forbidden = ["OTP_PEPPER_V1", "FINANCIAL_ENCRYPTION_KEY", "DATABASE_URL", "SESSION_SECRET"];
    let leaked = null;
    if (fs.existsSync(staticDir)) {
      const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) walk(full);
          else if (entry.name.endsWith(".js")) {
            const content = fs.readFileSync(full, "utf8");
            for (const k of forbidden) {
              if (content.includes(k)) leaked = `${k} in ${entry.name}`;
            }
          }
        }
      };
      walk(staticDir);
    }
    check(!leaked, "Frontend static bundles contain zero backend secret names", leaked || "");
  } finally {
    await prisma.$disconnect();
  }

  console.log(`\n=== Phase 4.1 Summary: ${passed} passed, ${failed} failed ===`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error("Phase 4.1 test runner error:", err);
  process.exit(1);
});
