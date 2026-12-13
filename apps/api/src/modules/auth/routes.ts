import type { FastifyInstance } from "fastify";
import crypto from "crypto";
import { prisma } from "../../lib/prisma";
import {
  generateNumericOtp,
  generateSalt,
  computeOtpHmac,
  timingSafeEqualHmac,
  verifyPassword,
  hashPassword,
} from "../../lib/crypto";
import { sendOtpSms } from "../../lib/sms";
import { createDbSessionCookie, clearSessionCookie, getCurrentSession, getCurrentUser, ADMIN_SESSION_COOKIE_NAME } from "../../lib/session";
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
        await prisma.loginAttempt.create({
          data: {
            identifier: challenge.phoneE164,
            authType: "OTP",
            success: false,
            ipAddress: getClientIp(request),
            userAgent: getUserAgent(request)?.slice(0, 500) || null,
            failureReason: errCode,
          },
        }).catch(() => {});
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

      await createDbSessionCookie(reply, userAccount.id, verifiedPhone, roleIds, {
        ipAddress: getClientIp(request),
        userAgent: getUserAgent(request),
      });

      await prisma.loginAttempt.create({
        data: {
          identifier: verifiedPhone,
          authType: "OTP",
          success: true,
          ipAddress: getClientIp(request),
          userAgent: getUserAgent(request)?.slice(0, 500) || null,
        },
      }).catch(() => {});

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
        await prisma.loginAttempt.create({
          data: {
            identifier: emailNormalized,
            authType: "ADMIN_PASSWORD",
            success: false,
            ipAddress: getClientIp(request),
            userAgent: getUserAgent(request)?.slice(0, 500) || null,
            failureReason: "USER_NOT_FOUND_OR_INACTIVE",
          },
        }).catch(() => {});
        return reply.code(401).send({ success: false, error: "Invalid administrator email or password." });
      }

      if (user.lockedUntil && user.lockedUntil > new Date()) {
        await prisma.loginAttempt.create({
          data: {
            identifier: emailNormalized,
            authType: "ADMIN_PASSWORD",
            success: false,
            ipAddress: getClientIp(request),
            userAgent: getUserAgent(request)?.slice(0, 500) || null,
            failureReason: "ACCOUNT_LOCKED",
          },
        }).catch(() => {});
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
        await prisma.loginAttempt.create({
          data: {
            identifier: emailNormalized,
            authType: "ADMIN_PASSWORD",
            success: false,
            ipAddress: getClientIp(request),
            userAgent: getUserAgent(request)?.slice(0, 500) || null,
            failureReason: "INVALID_PASSWORD",
          },
        }).catch(() => {});
        return reply.code(401).send({ success: false, error: "Invalid administrator email or password." });
      }

      const roles = user.userRoles.map((r) => r.roleId);
      if (!roles.includes("ADMIN")) {
        await prisma.loginAttempt.create({
          data: {
            identifier: emailNormalized,
            authType: "ADMIN_PASSWORD",
            success: false,
            ipAddress: getClientIp(request),
            userAgent: getUserAgent(request)?.slice(0, 500) || null,
            failureReason: "NOT_ADMIN",
          },
        }).catch(() => {});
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
      await createDbSessionCookie(reply, user.id, identifier, roles, {
        ipAddress: getClientIp(request),
        userAgent: getUserAgent(request),
        cookieName: ADMIN_SESSION_COOKIE_NAME,
      });

      await prisma.loginAttempt.create({
        data: {
          identifier: emailNormalized,
          authType: "ADMIN_PASSWORD",
          success: true,
          ipAddress: getClientIp(request),
          userAgent: getUserAgent(request)?.slice(0, 500) || null,
        },
      }).catch(() => {});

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
  app.post("/api/auth/logout", async (request, reply) => {
    const body = ((request.body || {}) as Record<string, unknown>);
    const scope = body.scope === "admin" ? "admin" : body.scope === "all" ? "all" : "user";
    if (scope === "all") {
      for (const s of ["admin", "user"] as const) {
        const sess = getCurrentSession(request, s);
        if (sess?.sid) {
          await prisma.userSession.updateMany({
            where: { id: sess.sid, revokedAt: null },
            data: { revokedAt: new Date(), revokedByUserId: sess.userId },
          }).catch(() => {});
        }
      }
      clearSessionCookie(reply, "all");
    } else {
      const session = getCurrentSession(request, scope);
      if (session?.sid) {
        await prisma.userSession.updateMany({
          where: { id: session.sid, revokedAt: null },
          data: { revokedAt: new Date(), revokedByUserId: session.userId },
        }).catch(() => {});
      }
      clearSessionCookie(reply, scope);
    }
    return reply.send({ success: true, message: "Logged out successfully." });
  });

  // POST /api/auth/admin/forgot-password (B18)
  app.post("/api/auth/admin/forgot-password", async (request, reply) => {
    try {
      const body = (request.body || {}) as Record<string, unknown>;
      const emailRaw = (body.email || "").toString().trim();
      if (!emailRaw) {
        return reply.code(400).send({ success: false, error: "Administrator email is required." });
      }
      const emailNormalized = emailRaw.toLowerCase();
      const user = await prisma.userAccount.findUnique({
        where: { emailNormalized },
        include: { userRoles: true, phoneAssociations: { where: { isActive: true } } },
      });
      const roles = user?.userRoles.map((r) => r.roleId) || [];
      if (!user || !user.isActive || !roles.includes("ADMIN")) {
        return reply.send({
          success: true,
          message: "If an active administrator account matches this email, a verification reset code has been generated.",
        });
      }

      const phoneE164 = user.phoneAssociations[0]?.phoneE164 || `ADMIN:${user.id.slice(0, 12)}`;
      const sessionFlowId = crypto.randomUUID();
      const otpCode = generateNumericOtp();
      const salt = generateSalt();
      const otpHmac = computeOtpHmac(otpCode, salt, "v1");
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

      const challenge = await prisma.otpChallenge.create({
        data: {
          sessionFlowId,
          phoneE164,
          otpHmac,
          salt,
          pepperKeyId: "v1",
          purpose: "ADMIN_PASSWORD_RESET",
          attemptsCount: 0,
          maxAttempts: 5,
          ipAddress: getClientIp(request),
          clientFingerprint: getUserAgent(request) || "unknown",
          expiresAt,
        },
      });

      const delivery = await sendOtpSms(phoneE164, otpCode, "ADMIN_PASSWORD_RESET");

      await recordAuditLog({
        actorUserId: user.id,
        action: "ADMIN_FORGOT_PASSWORD_REQUESTED",
        targetEntity: "UserAccount",
        targetId: user.id,
        clientIp: getClientIp(request),
        sanitizedDiff: { email: emailNormalized },
      });

      return reply.send({
        success: true,
        message: "Password reset verification code generated.",
        challengeId: challenge.id,
        sessionFlowId,
        devOtp: delivery.devOtp,
      });
    } catch (err: unknown) {
      console.error("[ADMIN-FORGOT-PASSWORD-ERROR]", err);
      return reply.code(500).send({ success: false, error: "Failed to initiate password reset." });
    }
  });

  // POST /api/auth/admin/reset-password (B18)
  app.post("/api/auth/admin/reset-password", async (request, reply) => {
    try {
      const body = (request.body || {}) as Record<string, unknown>;
      const emailRaw = (body.email || "").toString().trim();
      const sessionFlowId = (body.sessionFlowId || "").toString().trim();
      const challengeId = (body.challengeId || "").toString().trim();
      const otpCode = (body.otpCode || body.otp || "").toString().trim();
      const newPassword = (body.newPassword || "").toString();

      if (!emailRaw || !sessionFlowId || !otpCode || newPassword.length < 8) {
        return reply.code(400).send({
          success: false,
          error: "Email, verification code, and a new password (minimum 8 characters) are required.",
        });
      }

      const emailNormalized = emailRaw.toLowerCase();
      const user = await prisma.userAccount.findUnique({
        where: { emailNormalized },
        include: { userRoles: true },
      });
      if (!user || !user.isActive || !user.userRoles.some((r) => r.roleId === "ADMIN")) {
        return reply.code(400).send({ success: false, error: "Invalid administrator reset request." });
      }

      const challenge = await prisma.otpChallenge.findFirst({
        where: challengeId ? { id: challengeId, sessionFlowId } : { sessionFlowId },
        orderBy: { createdAt: "desc" },
      });
      if (!challenge || challenge.purpose !== "ADMIN_PASSWORD_RESET" || challenge.isConsumed || challenge.expiresAt <= new Date()) {
        return reply.code(400).send({ success: false, error: "Reset verification code is invalid or expired." });
      }

      const candidateHmac = computeOtpHmac(otpCode, challenge.salt, challenge.pepperKeyId);
      const isMatch = timingSafeEqualHmac(challenge.otpHmac, candidateHmac);
      const procedureRows = await prisma.$queryRaw<ProcedureResult[]>`
        SELECT success, error_code, phone_e164, attempts_remaining
        FROM record_otp_challenge_result(
          ${challenge.id}::uuid,
          ${sessionFlowId}::uuid,
          ${"ADMIN_PASSWORD_RESET"}::varchar,
          ${isMatch}::boolean
        );
      `;
      if (!procedureRows[0]?.success) {
        return reply.code(400).send({ success: false, error: "Incorrect reset verification code." });
      }

      const passwordHash = hashPassword(newPassword);
      await prisma.$transaction(async (tx) => {
        await tx.userAccount.update({
          where: { id: user.id },
          data: { passwordHash, failedAuthCount: 0, lockedUntil: null },
        });
        await tx.userSession.updateMany({
          where: { userId: user.id, revokedAt: null },
          data: { revokedAt: new Date(), revokedByUserId: user.id },
        });
      });

      await recordAuditLog({
        actorUserId: user.id,
        action: "ADMIN_PASSWORD_RESET",
        targetEntity: "UserAccount",
        targetId: user.id,
        clientIp: getClientIp(request),
        sanitizedDiff: { email: emailNormalized },
      });

      return reply.send({ success: true, message: "Administrator password has been reset. Please sign in." });
    } catch (err: unknown) {
      console.error("[ADMIN-RESET-PASSWORD-ERROR]", err);
      return reply.code(500).send({ success: false, error: "Failed to reset administrator password." });
    }
  });

  // GET /api/auth/session
  app.get("/api/auth/session", async (request, reply) => {
    try {
      const query = (request.query || {}) as Record<string, string | undefined>;
      const scope = query.scope === "admin" ? "admin" : query.scope === "user" ? "user" : undefined;
      const user = await getCurrentUser(request, scope);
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
