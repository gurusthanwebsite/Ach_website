import type { FastifyInstance } from "fastify";
import crypto from "crypto";
import { prisma } from "../../lib/prisma";
import { generateNumericOtp, generateSalt, computeOtpHmac, timingSafeEqualHmac, verifyPassword } from "../../lib/crypto";
import { sendOtpSms } from "../../lib/sms";
import { createSessionCookie, clearSessionCookie, getCurrentUser } from "../../lib/session";
import { recordAuditLog } from "../../lib/audit";
import { sanitizeBigInt } from "../../lib/bigint";
import { getClientIp, getUserAgent } from "../../middleware/auth";

interface ProcedureResult {
  success: boolean;
  error_code: string | null;
  phone_e164: string | null;
  attempts_remaining: number;
}

export async function authRoutes(app: FastifyInstance) {
  // POST /api/auth/otp/request
  app.post("/api/auth/otp/request", async (request, reply) => {
    try {
      const body = (request.body || {}) as Record<string, unknown>;
      const rawPhone = (body.phone || body.phoneE164 || "").toString().trim();
      const purpose = (body.purpose || "LOGIN_OR_REGISTER").toString().trim();

      if (!rawPhone) {
        return reply.code(400).send({ success: false, error: "Phone number is required." });
      }

      let phoneE164 = rawPhone.replace(/\s+/g, "").replace(/-/g, "");
      if (!phoneE164.startsWith("+")) {
        if (phoneE164.length === 10) {
          phoneE164 = `+91${phoneE164}`;
        } else {
          phoneE164 = `+${phoneE164}`;
        }
      }

      if (!/^\+[1-9]\d{7,14}$/.test(phoneE164)) {
        return reply.code(400).send({
          success: false,
          error: "Invalid phone number format. Please enter a valid mobile number with country code.",
        });
      }

      const bucketKey = `otp_cooldown:${phoneE164}`;
      const now = new Date();
      const existingBucket = await prisma.rateLimitBucket.findUnique({ where: { bucketKey } });

      if (existingBucket && existingBucket.windowExpiresAt > now) {
        if (existingBucket.hitCount >= 5) {
          const remainingSec = Math.ceil((existingBucket.windowExpiresAt.getTime() - now.getTime()) / 1000);
          return reply.code(429).send({
            success: false,
            error: `Too many OTP requests. Please wait ${remainingSec} seconds before requesting again.`,
            cooldownRemainingSeconds: remainingSec,
          });
        }
        await prisma.rateLimitBucket.update({
          where: { bucketKey },
          data: { hitCount: { increment: 1 } },
        });
      } else {
        const windowExpiresAt = new Date(now.getTime() + 15 * 60 * 1000);
        await prisma.rateLimitBucket.upsert({
          where: { bucketKey },
          create: { bucketKey, hitCount: 1, windowExpiresAt },
          update: { hitCount: 1, windowExpiresAt },
        });
      }

      const otpCode = generateNumericOtp();
      const salt = generateSalt(16);
      const otpHmac = computeOtpHmac(otpCode, salt, "v1");
      const sessionFlowId = crypto.randomUUID();
      const expiresAt = new Date(now.getTime() + 5 * 60 * 1000);
      const ipAddress = getClientIp(request);
      const clientFingerprint = getUserAgent(request).slice(0, 120);

      const challenge = await prisma.otpChallenge.create({
        data: {
          sessionFlowId,
          phoneE164,
          otpHmac,
          salt,
          pepperKeyId: "v1",
          purpose,
          attemptsCount: 0,
          maxAttempts: 5,
          ipAddress,
          clientFingerprint,
          expiresAt,
        },
      });

      const delivery = await sendOtpSms(phoneE164, otpCode, purpose);

      return reply.send({
        success: true,
        message: "OTP dispatched successfully.",
        challengeId: challenge.id,
        sessionFlowId,
        phoneE164,
        expiresAt: challenge.expiresAt,
        devOtp: delivery.devOtp,
      });
    } catch (err: unknown) {
      console.error("[OTP-REQUEST-ERROR]", err);
      return reply.code(500).send({ success: false, error: "Internal server error while processing OTP request." });
    }
  });

  // POST /api/auth/otp/verify
  app.post("/api/auth/otp/verify", async (request, reply) => {
    try {
      const body = (request.body || {}) as Record<string, unknown>;
      const sessionFlowId = (body.sessionFlowId || "").toString().trim();
      const challengeId = (body.challengeId || "").toString().trim();
      const otpCode = (body.otpCode || body.otp || "").toString().trim();
      const purpose = (body.purpose || "LOGIN_OR_REGISTER").toString().trim();

      if (!sessionFlowId || !otpCode) {
        return reply.code(400).send({ success: false, error: "Verification session and OTP code are required." });
      }

      const challenge = await prisma.otpChallenge.findFirst({
        where: challengeId ? { id: challengeId, sessionFlowId } : { sessionFlowId },
        orderBy: { createdAt: "desc" },
      });

      if (!challenge || challenge.sessionFlowId !== sessionFlowId || challenge.purpose !== purpose) {
        return reply.code(404).send({ success: false, error: "Challenge not found or session flow mismatch." });
      }

      if (challenge.isConsumed) {
        return reply.code(400).send({ success: false, error: "This OTP challenge has already been consumed." });
      }

      if (challenge.expiresAt <= new Date()) {
        return reply.code(400).send({ success: false, error: "This OTP has expired. Please request a new OTP code." });
      }

      if (challenge.attemptsCount >= challenge.maxAttempts) {
        return reply.code(429).send({ success: false, error: "Maximum verification attempts exceeded. Please request a new OTP." });
      }

      const candidateHmac = computeOtpHmac(otpCode, challenge.salt, challenge.pepperKeyId);
      const isMatch = timingSafeEqualHmac(challenge.otpHmac, candidateHmac);

      const procedureRows = await prisma.$queryRaw<ProcedureResult[]>`
        SELECT success, error_code, phone_e164, attempts_remaining
        FROM record_otp_challenge_result(
          ${challenge.id}::uuid,
          ${sessionFlowId}::uuid,
          ${purpose}::varchar,
          ${isMatch}::boolean
        );
      `;

      const result = procedureRows[0];
      if (!result || !result.success) {
        const errCode = result?.error_code || "VERIFICATION_FAILED";
        const remaining = result?.attempts_remaining ?? 0;
        return reply.code(400).send({
          success: false,
          error:
            errCode === "INVALID_OTP_CODE"
              ? `Incorrect OTP code. ${remaining} attempt(s) remaining.`
              : errCode === "MAX_ATTEMPTS_EXCEEDED"
              ? "Maximum attempts exceeded. This OTP has been invalidated."
              : "OTP verification failed.",
          errorCode: errCode,
          attemptsRemaining: remaining,
        });
      }

      const verifiedPhone = result.phone_e164 || challenge.phoneE164;

      const existingPhoneAssoc = await prisma.userPhoneAssociation.findFirst({
        where: { phoneE164: verifiedPhone, isActive: true },
        include: {
          user: {
            include: {
              userRoles: { include: { role: true } },
              supporterAccesses: { where: { isActive: true }, include: { supporter: true } },
            },
          },
        },
      });

      let userAccount = existingPhoneAssoc?.user;
      let isNewUser = false;

      if (!userAccount) {
        isNewUser = true;
        userAccount = await prisma.userAccount.create({
          data: {
            isActive: true,
            lastLoginAt: new Date(),
            phoneAssociations: {
              create: {
                phoneE164: verifiedPhone,
                countryCode: verifiedPhone.slice(0, 3) || "+91",
                nationalNumber: verifiedPhone.slice(3) || verifiedPhone,
                isPrimary: true,
                isActive: true,
                verifiedAt: new Date(),
              },
            },
            userRoles: {
              create: { roleId: "SUPPORTER" },
            },
          },
          include: {
            userRoles: { include: { role: true } },
            supporterAccesses: { where: { isActive: true }, include: { supporter: true } },
          },
        });
      } else {
        await prisma.userAccount.update({
          where: { id: userAccount.id },
          data: { lastLoginAt: new Date(), failedAuthCount: 0 },
        });
      }

      const primaryAccess = userAccount.supporterAccesses.find((a) => a.accessType === "PRIMARY_OWNER");
      const hasProfile = Boolean(primaryAccess?.supporter);
      const roleIds = userAccount.userRoles.map((ur) => ur.roleId);

      createSessionCookie(reply, userAccount.id, verifiedPhone, roleIds);

      return reply.send({
        success: true,
        message: isNewUser ? "Account created and authenticated." : "Authentication successful.",
        userId: userAccount.id,
        phoneE164: verifiedPhone,
        roles: roleIds,
        isNewUser,
        hasProfile,
        supporter: primaryAccess?.supporter || null,
      });
    } catch (err: unknown) {
      console.error("[OTP-VERIFY-ERROR]", err);
      return reply.code(500).send({ success: false, error: "Internal server error during OTP verification." });
    }
  });

  // POST /api/auth/admin/login
  app.post("/api/auth/admin/login", async (request, reply) => {
    try {
      const body = (request.body || {}) as Record<string, unknown>;
      const emailRaw = (body.email || "").toString().trim();
      const password = (body.password || "").toString();

      if (!emailRaw || !password) {
        return reply.code(400).send({ success: false, error: "Administrator email and password are required." });
      }

      const emailNormalized = emailRaw.toLowerCase();

      const user = await prisma.userAccount.findUnique({
        where: { emailNormalized },
        include: {
          userRoles: true,
          phoneAssociations: { where: { isActive: true } },
        },
      });

      if (!user || !user.isActive || user.deletedAt || !user.passwordHash) {
        return reply.code(401).send({ success: false, error: "Invalid administrator email or password." });
      }

      if (user.lockedUntil && user.lockedUntil > new Date()) {
        return reply.code(423).send({
          success: false,
          error: "Administrator account is temporarily locked. Please try again later.",
        });
      }

      const isPasswordValid = verifyPassword(password, user.passwordHash);
      if (!isPasswordValid) {
        const nextFailedCount = user.failedAuthCount + 1;
        await prisma.userAccount.update({
          where: { id: user.id },
          data: {
            failedAuthCount: nextFailedCount,
            lockedUntil: nextFailedCount >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null,
          },
        });
        return reply.code(401).send({ success: false, error: "Invalid administrator email or password." });
      }

      const roles = user.userRoles.map((r) => r.roleId);
      if (!roles.includes("ADMIN")) {
        return reply.code(403).send({
          success: false,
          error: "Access denied. This account does not hold ADMIN privileges.",
        });
      }

      await prisma.userAccount.update({
        where: { id: user.id },
        data: { failedAuthCount: 0, lockedUntil: null, lastLoginAt: new Date() },
      });

      const identifier = user.phoneAssociations[0]?.phoneE164 || user.email || emailNormalized;
      createSessionCookie(reply, user.id, identifier, roles);

      await recordAuditLog({
        actorUserId: user.id,
        action: "ADMIN_LOGIN",
        targetEntity: "UserAccount",
        targetId: user.id,
        clientIp: getClientIp(request),
        sanitizedDiff: { email: emailNormalized, method: "EMAIL_PASSWORD" },
      });

      return reply.send({
        success: true,
        message: "Administrator authenticated successfully.",
        user: { id: user.id, email: user.email, roles },
      });
    } catch (err: unknown) {
      console.error("[ADMIN-LOGIN-ERROR]", err);
      return reply.code(500).send({ success: false, error: "Internal server error during administrator login." });
    }
  });

  // POST /api/auth/logout
  app.post("/api/auth/logout", async (_request, reply) => {
    clearSessionCookie(reply);
    return reply.send({ success: true, message: "Logged out successfully." });
  });

  // GET /api/auth/session
  app.get("/api/auth/session", async (request, reply) => {
    try {
      const user = await getCurrentUser(request);
      if (!user) {
        return reply.send({ authenticated: false, user: null });
      }

      const primaryAccess = user.supporterAccesses.find((a) => a.accessType === "PRIMARY_OWNER");
      const activePhone = user.phoneAssociations.find((p) => p.isPrimary)?.phoneE164 || user.phoneAssociations[0]?.phoneE164;
      const hasProfile = Boolean(primaryAccess?.supporter);

      return reply.send(
        sanitizeBigInt({
          authenticated: true,
          hasProfile,
          hasSupporterProfile: hasProfile,
          session: {
            userId: user.id,
            phoneE164: activePhone,
            roles: user.userRoles.map((ur) => ur.roleId),
          },
          user: {
            id: user.id,
            email: user.email,
            phoneE164: activePhone,
            roles: user.userRoles.map((ur) => ur.roleId),
            hasProfile,
            supporter: primaryAccess?.supporter || null,
            allLinkedProfiles: user.supporterAccesses.map((a) => ({
              accessType: a.accessType,
              supporter: a.supporter,
            })),
          },
        })
      );
    } catch (err: unknown) {
      console.error("[SESSION-QUERY-ERROR]", err);
      return reply.code(500).send({ authenticated: false, error: "Failed to query session." });
    }
  });
}
