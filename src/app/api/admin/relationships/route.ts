import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/session";
import { sanitizeBigInt } from "@/lib/bigint";
import { recordAuditLog } from "@/lib/audit";
import { Prisma, SupporterLeaderRelationType, RelationStatus } from "@prisma/client";

/**
 * GET /api/admin/relationships
 * List supporter-to-leader relationships with filters.
 */
export async function GET(req: NextRequest) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Authentication required" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const supporterId = searchParams.get("supporterId") || undefined;
    const leaderNodeId = searchParams.get("leaderNodeId") || undefined;
    const status = searchParams.get("status") as RelationStatus | undefined;
    const relationshipType = searchParams.get("type") as SupporterLeaderRelationType | undefined;
    const search = searchParams.get("search")?.trim() || "";

    const where: Prisma.SupporterLeaderRelationshipWhereInput = {};

    if (supporterId) where.supporterId = supporterId;
    if (leaderNodeId) where.leaderNodeId = leaderNodeId;
    if (status) where.status = status;
    if (relationshipType) where.relationshipType = relationshipType;

    if (search) {
      where.OR = [
        { supporter: { displayName: { contains: search, mode: "insensitive" } } },
        { supporter: { contactPhoneE164: { contains: search } } },
        { leaderNode: { supporter: { displayName: { contains: search, mode: "insensitive" } } } },
      ];
    }

    const relationships = await prisma.supporterLeaderRelationship.findMany({
      where,
      orderBy: [{ isPrimary: "desc" }, { establishedAt: "desc" }],
      include: {
        supporter: {
          select: {
            id: true,
            displayName: true,
            contactPhoneE164: true,
            contactEmail: true,
            city: true,
            stateProvince: true,
          },
        },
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
      },
    });

    return NextResponse.json(
      sanitizeBigInt({
        success: true,
        total: relationships.length,
        relationships,
      })
    );
  } catch (err: unknown) {
    const error = err as Error;
    console.error("[ADMIN-RELATIONSHIPS-GET-ERROR]", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

/**
 * POST /api/admin/relationships
 * Establish or update a supporter-to-leader relationship.
 * A supporter can have multiple relationships, with primary designation rules.
 * Never transfers devotee ownership.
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
    const { supporterId, leaderNodeId, relationshipType, isPrimary, notes } = body;

    if (!supporterId || !leaderNodeId || !relationshipType) {
      return NextResponse.json(
        { success: false, error: "supporterId, leaderNodeId, and relationshipType are required." },
        { status: 400 }
      );
    }

    // 1. Verify supporter and leader exist
    const [supporter, leader] = await Promise.all([
      prisma.supporter.findUnique({ where: { id: supporterId } }),
      prisma.leaderNetworkNode.findUnique({
        where: { id: leaderNodeId },
        include: { supporter: { select: { displayName: true } } },
      }),
    ]);

    if (!supporter) {
      return NextResponse.json({ success: false, error: "Supporter profile not found." }, { status: 404 });
    }
    if (!leader) {
      return NextResponse.json({ success: false, error: "Leader node not found." }, { status: 404 });
    }

    // 2. Prevent leader from becoming their own supporter relationship
    if (leader.supporterId === supporterId) {
      return NextResponse.json(
        { success: false, error: "A leader cannot be assigned as a supporter mentor/coordinator to themselves." },
        { status: 400 }
      );
    }

    // 3. Check for existing active relationship of same type
    const existingActive = await prisma.supporterLeaderRelationship.findFirst({
      where: {
        supporterId,
        leaderNodeId,
        relationshipType,
        status: "ACTIVE",
      },
    });

    if (existingActive) {
      return NextResponse.json(
        {
          success: false,
          error: `An active ${relationshipType} relationship already exists between ${supporter.displayName} and Leader ${leader.supporter.displayName}.`,
        },
        { status: 409 }
      );
    }

    const shouldBePrimary = Boolean(isPrimary);
    const now = new Date();

    // 4. Transactional insert & primary enforcement
    const relationship = await prisma.$transaction(async (tx) => {
      // If marking as primary, demote any other active primary relationships for this supporter
      if (shouldBePrimary) {
        await tx.supporterLeaderRelationship.updateMany({
          where: {
            supporterId,
            status: "ACTIVE",
            isPrimary: true,
          },
          data: { isPrimary: false },
        });
      }

      return await tx.supporterLeaderRelationship.create({
        data: {
          supporterId,
          leaderNodeId,
          relationshipType,
          isPrimary: shouldBePrimary,
          status: "ACTIVE",
          notes: notes || null,
          establishedAt: now,
        },
        include: {
          supporter: { select: { displayName: true, contactPhoneE164: true } },
          leaderNode: {
            include: { supporter: { select: { displayName: true } } },
          },
        },
      });
    });

    // 5. Record Audit Log
    await recordAuditLog({
      actorUserId: session.userId,
      action: "SUPPORTER_LEADER_RELATIONSHIP_ESTABLISHED",
      targetEntity: "supporter_leader_relationships",
      targetId: relationship.id,
      clientIp: req.headers.get("x-forwarded-for") || "127.0.0.1",
      sanitizedDiff: {
        relationshipId: relationship.id,
        supporterId,
        supporterName: supporter.displayName,
        leaderNodeId,
        leaderName: leader.supporter.displayName,
        relationshipType,
        isPrimary: shouldBePrimary,
        notes: notes || null,
      },
    });

    return NextResponse.json(
      sanitizeBigInt({
        success: true,
        message: `Assigned ${supporter.displayName} to Leader ${leader.supporter.displayName} as ${relationshipType}.`,
        relationship,
      }),
      { status: 201 }
    );
  } catch (err: unknown) {
    const error = err as Error;
    console.error("[ADMIN-RELATIONSHIP-POST-ERROR]", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

/**
 * PATCH /api/admin/relationships
 * Conclude, transfer, or modify a relationship.
 */
export async function PATCH(req: NextRequest) {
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
    const { id, status, isPrimary, notes } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: "Relationship ID is required." }, { status: 400 });
    }

    const existing = await prisma.supporterLeaderRelationship.findUnique({
      where: { id },
      include: {
        supporter: { select: { displayName: true } },
        leaderNode: { include: { supporter: { select: { displayName: true } } } },
      },
    });

    if (!existing) {
      return NextResponse.json({ success: false, error: "Relationship record not found." }, { status: 404 });
    }

    const now = new Date();
    const targetStatus = status || existing.status;
    const isConcluding = (targetStatus === "INACTIVE" || targetStatus === "TRANSFERRED") && existing.status === "ACTIVE";

    const updated = await prisma.$transaction(async (tx) => {
      if (isPrimary === true && !existing.isPrimary) {
        await tx.supporterLeaderRelationship.updateMany({
          where: {
            supporterId: existing.supporterId,
            status: "ACTIVE",
            isPrimary: true,
          },
          data: { isPrimary: false },
        });
      }

      return await tx.supporterLeaderRelationship.update({
        where: { id },
        data: {
          status: targetStatus,
          isPrimary: isPrimary !== undefined ? isPrimary : existing.isPrimary,
          notes: notes !== undefined ? notes : existing.notes,
          concludedAt: isConcluding ? now : existing.concludedAt,
        },
      });
    });

    await recordAuditLog({
      actorUserId: session.userId,
      action: isConcluding ? "SUPPORTER_LEADER_RELATIONSHIP_CONCLUDED" : "SUPPORTER_LEADER_RELATIONSHIP_UPDATED",
      targetEntity: "supporter_leader_relationships",
      targetId: id,
      clientIp: req.headers.get("x-forwarded-for") || "127.0.0.1",
      sanitizedDiff: {
        relationshipId: id,
        supporterName: existing.supporter.displayName,
        leaderName: existing.leaderNode.supporter.displayName,
        previousStatus: existing.status,
        newStatus: targetStatus,
        isPrimary: updated.isPrimary,
      },
    });

    return NextResponse.json(
      sanitizeBigInt({
        success: true,
        message: "Relationship updated successfully.",
        relationship: updated,
      })
    );
  } catch (err: unknown) {
    const error = err as Error;
    console.error("[ADMIN-RELATIONSHIP-PATCH-ERROR]", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
