import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/session";
import { sanitizeBigInt } from "@/lib/bigint";
import { recordAuditLog } from "@/lib/audit";
import { getSubtreeLeaderIds } from "@/lib/hierarchy";
import { SupporterLeaderRelationType } from "@prisma/client";

async function resolveLeaderContext(userId: string) {
  const user = await prisma.userAccount.findUnique({
    where: { id: userId, isActive: true },
    include: {
      userRoles: true,
      supporterAccesses: { where: { isActive: true } },
    },
  });

  if (!user) return { error: "User account not found.", status: 401 as const };

  const roles = user.userRoles.map((r) => r.roleId);
  const isAdmin = roles.includes("ADMIN");

  const supporterIds = user.supporterAccesses.map((a) => a.supporterId);
  const leaderNode = supporterIds.length
    ? await prisma.leaderNetworkNode.findFirst({
        where: { supporterId: { in: supporterIds }, status: "ACTIVE" },
      })
    : null;

  if (!leaderNode && !isAdmin) {
    return {
      error: "Access denied. Only active appointed Leaders can manage supporters in their tree.",
      status: 403 as const,
    };
  }

  return { user, isAdmin, leaderNode };
}

/**
 * GET /api/leader/supporters
 * Lists registered users available for assignment to this leader's tree.
 */
export async function GET(req: NextRequest) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Authentication required" }, { status: 401 });
    }

    const ctx = await resolveLeaderContext(session.userId);
    if ("error" in ctx) {
      return NextResponse.json({ success: false, error: ctx.error }, { status: ctx.status });
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search")?.trim() || "";

    const users = await prisma.supporter.findMany({
      where: {
        deletedAt: null,
        profileStatus: "ACTIVE",
        ...(search
          ? {
              OR: [
                { displayName: { contains: search, mode: "insensitive" } },
                { contactPhoneE164: { contains: search } },
                { city: { contains: search, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: { displayName: "asc" },
      take: 100,
      select: {
        id: true,
        displayName: true,
        contactPhoneE164: true,
        city: true,
        stateProvince: true,
      },
    });

    return NextResponse.json(sanitizeBigInt({ success: true, users }));
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to load registered users";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

/**
 * POST /api/leader/supporters
 * Allows an active Leader to assign a registered user as a Supporter
 * strictly within their own tree (themselves or their direct/indirect Sub-Leaders).
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Authentication required" }, { status: 401 });
    }

    const ctx = await resolveLeaderContext(session.userId);
    if ("error" in ctx) {
      return NextResponse.json({ success: false, error: ctx.error }, { status: ctx.status });
    }

    const body = await req.json();
    const {
      supporterId,
      leaderNodeId,
      relationshipType = "SEVA_COORDINATOR",
      isPrimary = true,
      notes,
    } = body;

    if (!supporterId) {
      return NextResponse.json({ success: false, error: "Please select a registered user." }, { status: 400 });
    }

    const targetLeaderNodeId = leaderNodeId || ctx.leaderNode?.id;
    if (!targetLeaderNodeId) {
      return NextResponse.json({ success: false, error: "Target leader node is required." }, { status: 400 });
    }

    // Strict subtree check for Leaders (Admin can assign anywhere)
    if (!ctx.isAdmin && ctx.leaderNode) {
      const allowedNodeIds = await getSubtreeLeaderIds(ctx.leaderNode.id, true);
      if (!allowedNodeIds.includes(targetLeaderNodeId)) {
        return NextResponse.json(
          {
            success: false,
            error: "Forbidden. Leaders can only assign supporters within their own tree.",
          },
          { status: 403 }
        );
      }
    }

    const relType = Object.values(SupporterLeaderRelationType).includes(relationshipType)
      ? (relationshipType as SupporterLeaderRelationType)
      : SupporterLeaderRelationType.SEVA_COORDINATOR;

    const [supporter, targetLeader] = await Promise.all([
      prisma.supporter.findUnique({ where: { id: supporterId } }),
      prisma.leaderNetworkNode.findUnique({
        where: { id: targetLeaderNodeId },
        include: { supporter: { select: { displayName: true } } },
      }),
    ]);

    if (!supporter) {
      return NextResponse.json({ success: false, error: "Registered user profile not found." }, { status: 404 });
    }
    if (!targetLeader) {
      return NextResponse.json({ success: false, error: "Target leader node not found." }, { status: 404 });
    }

    if (targetLeader.supporterId === supporterId) {
      return NextResponse.json(
        { success: false, error: "A leader cannot be assigned as a supporter under themselves." },
        { status: 400 }
      );
    }

    const existingActive = await prisma.supporterLeaderRelationship.findFirst({
      where: {
        supporterId,
        leaderNodeId: targetLeaderNodeId,
        relationshipType: relType,
        status: "ACTIVE",
      },
    });

    if (existingActive) {
      return NextResponse.json(
        {
          success: false,
          error: `${supporter.displayName} is already assigned to ${targetLeader.supporter.displayName}.`,
        },
        { status: 409 }
      );
    }

    const shouldBePrimary = Boolean(isPrimary);
    const relationship = await prisma.$transaction(async (tx) => {
      if (shouldBePrimary) {
        await tx.supporterLeaderRelationship.updateMany({
          where: { supporterId, status: "ACTIVE", isPrimary: true },
          data: { isPrimary: false },
        });
      }

      return tx.supporterLeaderRelationship.create({
        data: {
          supporterId,
          leaderNodeId: targetLeaderNodeId,
          relationshipType: relType,
          isPrimary: shouldBePrimary,
          status: "ACTIVE",
          notes: notes?.trim() || null,
          establishedAt: new Date(),
        },
        include: {
          supporter: { select: { displayName: true, contactPhoneE164: true } },
          leaderNode: { include: { supporter: { select: { displayName: true } } } },
        },
      });
    });

    await recordAuditLog({
      actorUserId: session.userId,
      action: "SUPPORTER_ASSIGNED_BY_LEADER",
      targetEntity: "SupporterLeaderRelationship",
      targetId: relationship.id,
      sanitizedDiff: {
        supporterId,
        leaderNodeId: targetLeaderNodeId,
        relationshipType: relType,
      },
    });

    return NextResponse.json(
      sanitizeBigInt({
        success: true,
        message: `${supporter.displayName} assigned under ${targetLeader.supporter.displayName}.`,
        relationship,
      }),
      { status: 201 }
    );
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to assign supporter";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
