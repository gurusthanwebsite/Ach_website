import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateNumericOtp, generateSalt, computeOtpHmac } from "@/lib/crypto";
import { sendOtpSms } from "@/lib/sms";
import crypto from "crypto";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    let rawPhone = (body.phone || body.phoneE164 || "").toString().trim();
    const purpose = (body.purpose || "LOGIN_OR_REGISTER").toString().trim();

    if (!rawPhone) {
      return NextResponse.json({ success: false, error: "Phone number is required." }, { status: 400 });
    }

    // Standardize to E.164 format (defaults to +91 if 10-digit Indian mobile)
    let phoneE164 = rawPhone.replace(/\s+/g, "").replace(/-/g, "");
    if (!phoneE164.startsWith("+")) {
      if (phoneE164.length === 10) {
        phoneE164 = `+91${phoneE164}`;
      } else {
        phoneE164 = `+${phoneE164}`;
      }
    }

    // Simple E.164 format validation
    if (!/^\+[1-9]\d{7,14}$/.test(phoneE164)) {
      return NextResponse.json(
        { success: false, error: "Invalid phone number format. Please enter a valid mobile number with country code." },
        { status: 400 }
      );
    }

    // Rate Limiting Check (Cooldwon & Burst Cap using RateLimitBucket)
    const bucketKey = `otp_cooldown:${phoneE164}`;
    const now = new Date();
    const existingBucket = await prisma.rateLimitBucket.findUnique({
      where: { bucketKey },
    });

    if (existingBucket && existingBucket.windowExpiresAt > now) {
      if (existingBucket.hitCount >= 5) {
        const remainingSec = Math.ceil((existingBucket.windowExpiresAt.getTime() - now.getTime()) / 1000);
        return NextResponse.json(
          {
            success: false,
            error: `Too many OTP requests. Please wait ${remainingSec} seconds before requesting again.`,
            cooldownRemainingSeconds: remainingSec,
          },
          { status: 429 }
        );
      }
      // Increment hit count
      await prisma.rateLimitBucket.update({
        where: { bucketKey },
        data: { hitCount: { increment: 1 } },
      });
    } else {
      // Upsert bucket for 60-second cooldown / 15-minute rate limit window
      const windowExpiresAt = new Date(now.getTime() + 15 * 60 * 1000);
      await prisma.rateLimitBucket.upsert({
        where: { bucketKey },
        create: {
          bucketKey,
          hitCount: 1,
          windowExpiresAt,
        },
        update: {
          hitCount: 1,
          windowExpiresAt,
        },
      });
    }

    // Generate cryptographic OTP and HMAC
    const otpCode = generateNumericOtp();
    const salt = generateSalt(16);
    const otpHmac = computeOtpHmac(otpCode, salt, "v1");
    const sessionFlowId = crypto.randomUUID();
    const expiresAt = new Date(now.getTime() + 5 * 60 * 1000); // 5 minutes validity
    const ipAddress = (req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1").slice(0, 45);
    const clientFingerprint = (req.headers.get("user-agent") || "unknown").slice(0, 120);

    // Insert new challenge (each flow has a unique sessionFlowId and expires in 5 minutes)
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

    // Dispatch via OTP Delivery Adapter
    const delivery = await sendOtpSms(phoneE164, otpCode, purpose);

    return NextResponse.json({
      success: true,
      message: "OTP dispatched successfully.",
      challengeId: challenge.id,
      sessionFlowId,
      phoneE164,
      expiresAt: challenge.expiresAt,
      devOtp: delivery.devOtp, // Only populated in development
    });
  } catch (err: unknown) {
    console.error("[OTP-REQUEST-ERROR]", err);
    return NextResponse.json(
      { success: false, error: "Internal server error while processing OTP request." },
      { status: 500 }
    );
  }
}
