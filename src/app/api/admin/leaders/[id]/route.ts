import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/session";
import { sanitizeBigInt } from "@/lib/bigint";
import { recordAuditLog } from "@/lib/audit";
import { checkHierarchyCycle } from "@/lib/hierarchy";
import { LeadershipStatus, LeadershipLevel } from "@prisma/client";

/**
 * GET /api/admin/leaders/[id]
 * Fetch detailed leader profile, direct children, assigned supporters, and history.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Authentication required" }, { status: 401 });
    }

    const { id } = await params;

    const leader = await prisma.leaderNetworkNode.findUnique({
      where: { id },
      include: {
        supporter: {
          include: {
            interests: {
              where: { status: "ACTIVE" },
              include: { category: true },
            },
          },
        },
        parentLeader: {
          include: {
            supporter: {
              select: {
                id: true,
                displayName: true,
                contactPhoneE164: true,
              },
            },
          },
        },
        childLeaders: {
          include: {
            supporter: {
              select: {
                id: true,
                displayName: true,
                contactPhoneE164: true,
                city: true,
              },
            },
            _count: {
              select: { supporterLinks: { where: { status: "ACTIVE" } } },
            },
          },
        },
        supporterLinks: {
          where: { status: "ACTIVE" },
          include: {
            supporter: {
              select: {
                id: true,
                displayName: true,
                contactPhoneE164: true,
                contactEmail: true,
                city: true,
                stateProvince: true,
                interests: {
                  where: { status: "ACTIVE" },
                  include: { category: { select: { displayName: true } } },
                },
              },
            },
          },
        },
        historyEvents: {
          orderBy: { effectiveFrom: "desc" },
          take: 20,
          include: {
            changedBy: {
              select: {
                id: true,
                phoneAssociations: { where: { isPrimary: true }, select: { phoneE164: true } },
              },
            },
            previousParent: {
              select: {
                id: true,
                leadershipLevel: true,
                supporter: { select: { displayName: true } },
              },
            },
            newParent: {
              select: {
                id: true,
                leadershipLevel: true,
                supporter: { select: { displayName: true } },
              },
            },
          },
        },
      },
    });

    if (!leader) {
      return NextResponse.json({ success: false, error: "Leader not found." }, { status: 404 });
    }

    return NextResponse.json(
      sanitizeBigInt({
        success: true,
        leader,
      })
    );
  } catch (err: unknown) {
    const error = err as Error;
    console.error("[ADMIN-LEADER-GET-ID-ERROR]", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

/**
 * PATCH /api/admin/leaders/[id]
 * Reassign reporting parent, update leadership status, or change level.
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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
      return NextResponse.json({ success: false, error: "Requires administrative privileges." }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();
    const { status, parentLeaderId, leadershipLevel, reason, approvalNotes } = body;

    const existing = await prisma.leaderNetworkNode.findUnique({
      where: { id },
      include: {
        supporter: { select: { id: true, displayName: true } },
      },
    });

    if (!existing) {
      return NextResponse.json({ success: false, error: "Leader node not found." }, { status: 404 });
    }

    // 1. Cycle Prevention check if parentLeaderId is modified
    const isParentChanging = parentLeaderId !== undefined && parentLeaderId !== existing.parentLeaderId;
    if (isParentChanging && parentLeaderId !== null) {
      const cycleCheck = await checkHierarchyCycle(id, parentLeaderId);
      if (cycleCheck.isCycle) {
        return NextResponse.json(
          {
            success: false,
            error: cycleCheck.error || "Circular hierarchy error: Assigning this parent would create a reporting cycle.",
          },
          { status: 400 }
        );
      }
    }

    const now = new Date();
    const isStatusChanging = status && status !== existing.status;
    const targetStatus: LeadershipStatus = status || existing.status;
    const targetParentId = parentLeaderId !== undefined ? parentLeaderId : existing.parentLeaderId;
    const targetLevel: LeadershipLevel = leadershipLevel || existing.leadershipLevel;

    // 2. Perform atomic update and history logging
    const updatedLeader = await prisma.$transaction(async (tx) => {
      const updateData: Record<string, unknown> = {
        status: targetStatus,
        parentLeaderId: targetParentId,
        leadershipLevel: targetLevel,
      };

      if (approvalNotes !== undefined) {
        updateData.approvalNotes = approvalNotes;
      }

      if (targetStatus === "RETIRED" && existing.status !== "RETIRED") {
        updateData.retiredAt = now;
      } else if (targetStatus === "ACTIVE" && existing.status !== "ACTIVE") {
        updateData.approvedAt = now;
        updateData.approvedById = session.userId;
      }

      const updated = await tx.leaderNetworkNode.update({
        where: { id },
        data: updateData,
        include: {
          supporter: { select: { displayName: true } },
          parentLeader: {
            select: {
              id: true,
              leadershipLevel: true,
              supporter: { select: { displayName: true } },
            },
          },
        },
      });

      // Record in LeaderHierarchyHistory if parent or status changed
      if (isParentChanging || isStatusChanging) {
        await tx.leaderHierarchyHistory.create({
          data: {
            leaderNodeId: id,
            previousParentId: isParentChanging ? existing.parentLeaderId : null,
            newParentId: isParentChanging ? targetParentId : null,
            previousStatus: isStatusChanging ? existing.status : null,
            newStatus: targetStatus,
            changedByUserId: session.userId,
            reason: reason || (isParentChanging ? "Hierarchy reassignment" : `Status changed to ${targetStatus}`),
            effectiveFrom: now,
          },
        });
      }

      return updated;
    });

    // 3. Record Audit Log
    await recordAuditLog({
      actorUserId: session.userId,
      action: isParentChanging ? "LEADER_HIERARCHY_REASSIGNED" : "LEADER_STATUS_UPDATED",
      targetEntity: "leader_network_nodes",
      targetId: id,
      clientIp: req.headers.get("x-forwarded-for") || "127.0.0.1",
      sanitizedDiff: {
        leaderId: id,
        leaderName: existing.supporter.displayName,
        previousParentId: existing.parentLeaderId,
        newParentId: targetParentId,
        previousStatus: existing.status,
        newStatus: targetStatus,
        reason: reason || null,
      },
    });

    return NextResponse.json(
      sanitizeBigInt({
        success: true,
        message: `Leader ${existing.supporter.displayName} updated successfully.`,
        leader: updatedLeader,
      })
    );
  } catch (err: unknown) {
    const error = err as Error;
    console.error("[ADMIN-LEADER-PATCH-ERROR]", error);

    // PostgreSQL cycle trigger safeguard
    if (error.message.includes("Leadership cycle error")) {
      return NextResponse.json(
        { success: false, error: "Acyclic integrity violation: " + error.message },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
