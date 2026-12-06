import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/session";
import { sanitizeBigInt } from "@/lib/bigint";
import { recordAuditLog } from "@/lib/audit";
import { paisaToRupees } from "@/lib/financial";

/**
 * GET /api/admin/referrals
 * Returns all leader referral codes with performance metrics (attributed donation count & total rupees).
 */
export async function GET() {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Authentication required" }, { status: 401 });
    }

    const referralCodes = await prisma.donationReferralCode.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        leaderNode: {
          select: {
            id: true,
            leadershipLevel: true,
            status: true,
            supporter: {
              select: {
                id: true,
                displayName: true,
                contactPhoneE164: true,
              },
            },
          },
        },
        donations: {
          where: { settlementStatus: { in: ["SETTLED", "PARTIALLY_REFUNDED"] } },
          select: {
            amountPaisa: true,
          },
        },
        _count: {
          select: {
            donations: {
              where: { settlementStatus: { in: ["SETTLED", "PARTIALLY_REFUNDED"] } },
            },
          },
        },
      },
    });

    const formatted = referralCodes.map((rc) => {
      const totalPaise = rc.donations.reduce((acc, d) => acc + d.amountPaisa, BigInt(0));
      return {
        id: rc.id,
        code: rc.code,
        campaignId: rc.campaignId,
        description: rc.description,
        isActive: rc.isActive,
        createdAt: rc.createdAt,
        leader: rc.leaderNode
          ? {
              id: rc.leaderNode.id,
              level: rc.leaderNode.leadershipLevel,
              name: rc.leaderNode.supporter.displayName,
              phone: rc.leaderNode.supporter.contactPhoneE164,
            }
          : null,
        stats: {
          donationsCount: rc._count.donations,
          totalAmountRupees: paisaToRupees(totalPaise),
        },
      };
    });

    return NextResponse.json(
      sanitizeBigInt({
        success: true,
        referrals: formatted,
        referralCodes: formatted,
      })
    );
  } catch (err: unknown) {
    const error = err as Error;
    console.error("[REFERRALS-GET-ERROR]", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

/**
 * POST /api/admin/referrals
 * Generates and registers a unique donation referral code for a leader or seva campaign.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Authentication required" }, { status: 401 });
    }

    const user = await prisma.userAccount.findUnique({
      where: { id: session.userId, isActive: true },
      include: { userRoles: true },
    });
    const roles = user?.userRoles.map((r) => r.roleId) || [];
    if (!roles.includes("ADMIN") && !roles.includes("LEAD")) {
      return NextResponse.json({ success: false, error: "Requires ADMIN or LEAD role." }, { status: 403 });
    }

    const body = await req.json();
    const { code, leaderNodeId, campaignId, description } = body;

    if (!code || !code.trim()) {
      return NextResponse.json({ success: false, error: "Referral code string is required." }, { status: 400 });
    }

    const normalizedCode = code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");

    // Check for uniqueness
    const existing = await prisma.donationReferralCode.findUnique({
      where: { code: normalizedCode },
    });

    if (existing) {
      return NextResponse.json(
        { success: false, error: `Referral code '${normalizedCode}' is already registered.` },
        { status: 409 }
      );
    }

    if (leaderNodeId) {
      const leader = await prisma.leaderNetworkNode.findUnique({
        where: { id: leaderNodeId },
      });
      if (!leader) {
        return NextResponse.json({ success: false, error: "Leader node not found." }, { status: 404 });
      }
    }

    const created = await prisma.donationReferralCode.create({
      data: {
        code: normalizedCode,
        leaderNodeId: leaderNodeId || null,
        campaignId: campaignId?.trim() || null,
        description: description?.trim() || null,
        isActive: true,
      },
      include: {
        leaderNode: {
          select: {
            leadershipLevel: true,
            supporter: { select: { displayName: true } },
          },
        },
      },
    });

    await recordAuditLog({
      actorUserId: session.userId,
      action: "DONATION_REFERRAL_CODE_CREATED",
      targetEntity: "donation_referral_codes",
      targetId: created.id,
      clientIp: req.headers.get("x-forwarded-for") || "127.0.0.1",
      sanitizedDiff: {
        referralCode: created.code,
        leaderNodeId,
        leaderName: created.leaderNode?.supporter?.displayName || null,
        description,
      },
    });

    return NextResponse.json(
      sanitizeBigInt({
        success: true,
        message: `Referral code '${created.code}' created successfully.`,
        referral: created,
      }),
      { status: 201 }
    );
  } catch (err: unknown) {
    const error = err as Error;
    console.error("[REFERRALS-POST-ERROR]", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

/**
 * PATCH /api/admin/referrals
 * Toggle active status of a referral code.
 */
export async function PATCH(req: NextRequest) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Authentication required" }, { status: 401 });
    }

    const { id, isActive } = await req.json();
    if (!id || isActive === undefined) {
      return NextResponse.json({ success: false, error: "id and isActive are required." }, { status: 400 });
    }

    const updated = await prisma.donationReferralCode.update({
      where: { id },
      data: { isActive: Boolean(isActive) },
    });

    await recordAuditLog({
      actorUserId: session.userId,
      action: "DONATION_REFERRAL_CODE_STATUS_UPDATED",
      targetEntity: "donation_referral_codes",
      targetId: id,
      clientIp: req.headers.get("x-forwarded-for") || "127.0.0.1",
      sanitizedDiff: {
        code: updated.code,
        isActive: updated.isActive,
      },
    });

    return NextResponse.json(
      sanitizeBigInt({
        success: true,
        referral: updated,
      })
    );
  } catch (err: unknown) {
    const error = err as Error;
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
