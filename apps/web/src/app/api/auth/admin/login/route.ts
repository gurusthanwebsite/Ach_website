import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/crypto";
import { createSessionCookie } from "@/lib/session";
import { recordAuditLog } from "@/lib/audit";

/**
 * POST /api/auth/admin/login
 * Dedicated Email + Password authentication for Sanctuary Administrators.
 * Separate from regular user / leader phone OTP login.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const emailRaw = (body.email || "").toString().trim();
    const password = (body.password || "").toString();

    if (!emailRaw || !password) {
      return NextResponse.json(
        { success: false, error: "Administrator email and password are required." },
        { status: 400 }
      );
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
      return NextResponse.json(
        { success: false, error: "Invalid administrator email or password." },
        { status: 401 }
      );
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      return NextResponse.json(
        { success: false, error: "Administrator account is temporarily locked. Please try again later." },
        { status: 423 }
      );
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
      return NextResponse.json(
        { success: false, error: "Invalid administrator email or password." },
        { status: 401 }
      );
    }

    const roles = user.userRoles.map((r) => r.roleId);
    if (!roles.includes("ADMIN")) {
      return NextResponse.json(
        { success: false, error: "Access denied. This account does not hold ADMIN privileges." },
        { status: 403 }
      );
    }

    await prisma.userAccount.update({
      where: { id: user.id },
      data: {
        failedAuthCount: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
      },
    });

    const identifier = user.phoneAssociations[0]?.phoneE164 || user.email || emailNormalized;
    await createSessionCookie(user.id, identifier, roles);

    await recordAuditLog({
      actorUserId: user.id,
      action: "ADMIN_LOGIN",
      targetEntity: "UserAccount",
      targetId: user.id,
      sanitizedDiff: { email: emailNormalized, method: "EMAIL_PASSWORD" },
    });

    return NextResponse.json({
      success: true,
      message: "Administrator authenticated successfully.",
      user: {
        id: user.id,
        email: user.email,
        roles,
      },
    });
  } catch (err: unknown) {
    console.error("[ADMIN-LOGIN-ERROR]", err);
    return NextResponse.json(
      { success: false, error: "Internal server error during administrator login." },
      { status: 500 }
    );
  }
}
