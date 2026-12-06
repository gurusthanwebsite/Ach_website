import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { computeOtpHmac, timingSafeEqualHmac } from "@/lib/crypto";
import { createSessionCookie } from "@/lib/session";

interface ProcedureResult {
  success: boolean;
  error_code: string;
  phone_e164: string;
  attempts_remaining: number;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const challengeId = (body.challengeId || "").toString().trim();
    const sessionFlowId = (body.sessionFlowId || "").toString().trim();
    const otpCode = (body.otpCode || body.otp || "").toString().trim();
    const purpose = (body.purpose || "LOGIN_OR_REGISTER").toString().trim();

    if (!sessionFlowId || !otpCode) {
      return NextResponse.json(
        { success: false, error: "Missing required verification parameters (sessionFlowId, otpCode)." },
        { status: 400 }
      );
    }

    // 1. Fetch challenge row to retrieve stored HMAC, salt, pepperKeyId
    const challenge = challengeId
      ? await prisma.otpChallenge.findUnique({ where: { id: challengeId } })
      : await prisma.otpChallenge.findFirst({
          where: { sessionFlowId, purpose, isConsumed: false },
          orderBy: { createdAt: "desc" },
        });

    if (!challenge || challenge.sessionFlowId !== sessionFlowId || challenge.purpose !== purpose) {
      return NextResponse.json(
        { success: false, error: "Challenge not found or session flow mismatch." },
        { status: 404 }
      );
    }

    if (challenge.isConsumed) {
      return NextResponse.json(
        { success: false, error: "This OTP challenge has already been consumed." },
        { status: 400 }
      );
    }

    if (challenge.expiresAt <= new Date()) {
      return NextResponse.json(
        { success: false, error: "This OTP has expired. Please request a new OTP code." },
        { status: 400 }
      );
    }

    if (challenge.attemptsCount >= challenge.maxAttempts) {
      return NextResponse.json(
        { success: false, error: "Maximum verification attempts exceeded. Please request a new OTP." },
        { status: 429 }
      );
    }

    // 2. Compute candidate HMAC and perform constant-time comparison in Node.js runtime
    const candidateHmac = computeOtpHmac(otpCode, challenge.salt, challenge.pepperKeyId);
    const isMatch = timingSafeEqualHmac(challenge.otpHmac, candidateHmac);

    // 3. Execute atomic transition via the database procedure record_otp_challenge_result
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
      return NextResponse.json(
        {
          success: false,
          error:
            errCode === "INVALID_OTP_CODE"
              ? `Incorrect OTP code. ${remaining} attempt(s) remaining.`
              : errCode === "MAX_ATTEMPTS_EXCEEDED"
              ? "Maximum attempts exceeded. This OTP has been invalidated."
              : "OTP verification failed.",
          errorCode: errCode,
          attemptsRemaining: remaining,
        },
        { status: 400 }
      );
    }

    const verifiedPhone = result.phone_e164 || challenge.phoneE164;

    // 4. Resolve or create UserAccount and UserPhoneAssociation
    // Check if a UserPhoneAssociation already exists for this verified phone number
    const existingPhoneAssoc = await prisma.userPhoneAssociation.findFirst({
      where: {
        phoneE164: verifiedPhone,
        isActive: true,
      },
      include: {
        user: {
          include: {
            userRoles: { include: { role: true } },
            supporterAccesses: {
              where: { isActive: true },
              include: { supporter: true },
            },
          },
        },
      },
    });

    let userAccount = existingPhoneAssoc?.user;
    let isNewUser = false;

    if (!userAccount) {
      // First time this phone is authenticated: create fresh UserAccount and UserPhoneAssociation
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
            create: {
              roleId: "SUPPORTER",
            },
          },
        },
        include: {
          userRoles: { include: { role: true } },
          supporterAccesses: {
            where: { isActive: true },
            include: { supporter: true },
          },
        },
      });
    } else {
      // Update last login timestamp
      await prisma.userAccount.update({
        where: { id: userAccount.id },
        data: { lastLoginAt: new Date(), failedAuthCount: 0 },
      });
    }

    // 5. Check if user already has an active Supporter Profile linked
    const primaryAccess = userAccount.supporterAccesses.find((a) => a.accessType === "PRIMARY_OWNER");
    const hasProfile = Boolean(primaryAccess?.supporter);

    // Extract role IDs
    const roleIds = userAccount.userRoles.map((ur) => ur.roleId);

    // 6. Create secure HTTP-only session cookie
    await createSessionCookie(userAccount.id, verifiedPhone, roleIds);

    return NextResponse.json({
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
    return NextResponse.json(
      { success: false, error: "Internal server error during OTP verification." },
      { status: 500 }
    );
  }
}
