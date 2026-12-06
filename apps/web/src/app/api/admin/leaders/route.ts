import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/session";
import { sanitizeBigInt } from "@/lib/bigint";
import { recordAuditLog } from "@/lib/audit";
import { checkHierarchyCycle, buildHierarchyTree, FlatLeaderNode } from "@/lib/hierarchy";
import { Prisma, LeadershipLevel, LeadershipStatus } from "@prisma/client";

/**
 * GET /api/admin/leaders
 * Fetch all leaders with search, level, status filters, and optional tree formatting.
 */
export async function GET(req: NextRequest) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Authentication required" }, { status: 401 });
    }

    // Role check: ADMIN or LEAD
    const user = await prisma.userAccount.findUnique({
      where: { id: session.userId, isActive: true },
      include: { userRoles: true },
    });
    const roles = user?.userRoles.map((r) => r.roleId) || [];
    if (!roles.includes("ADMIN") && !roles.includes("LEAD")) {
      return NextResponse.json({ success: false, error: "Requires ADMIN or LEAD role" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search")?.trim() || "";
    const level = searchParams.get("level")?.trim() as LeadershipLevel | undefined;
    const status = searchParams.get("status")?.trim() as LeadershipStatus | undefined;
    const asTree = searchParams.get("tree") === "true";

    const where: Prisma.LeaderNetworkNodeWhereInput = {};

    if (level) {
      where.leadershipLevel = level;
    }
    if (status) {
      where.status = status;
    }
    if (search) {
      where.supporter = {
        OR: [
          { displayName: { contains: search, mode: "insensitive" } },
          { contactPhoneE164: { contains: search } },
          { city: { contains: search, mode: "insensitive" } },
          { contactEmail: { contains: search, mode: "insensitive" } },
        ],
      };
    }

    const nodes = await prisma.leaderNetworkNode.findMany({
      where,
      orderBy: [{ leadershipLevel: "asc" }, { createdAt: "desc" }],
      include: {
        supporter: {
          select: {
            id: true,
            displayName: true,
            contactPhoneE164: true,
            contactEmail: true,
            city: true,
            stateProvince: true,
            profileStatus: true,
          },
        },
        parentLeader: {
          select: {
            id: true,
            leadershipLevel: true,
            status: true,
            supporter: {
              select: {
                displayName: true,
                contactPhoneE164: true,
              },
            },
          },
        },
        _count: {
          select: {
            childLeaders: true,
            supporterLinks: {
              where: { status: "ACTIVE" },
            },
          },
        },
        ...(asTree
          ? {
              supporterLinks: {
                where: { status: "ACTIVE" },
                select: {
                  id: true,
                  relationshipType: true,
                  isPrimary: true,
                  supporter: {
                    select: {
                      id: true,
                      displayName: true,
                      contactPhoneE164: true,
                      city: true,
                    },
                  },
                },
                orderBy: [{ isPrimary: "desc" }, { establishedAt: "desc" }],
              },
            }
          : {}),
      },
    });

    if (asTree) {
      const tree = buildHierarchyTree(nodes as unknown as FlatLeaderNode[]);
      return NextResponse.json(
        sanitizeBigInt({
          success: true,
          total: nodes.length,
          tree,
        })
      );
    }

    return NextResponse.json(
      sanitizeBigInt({
        success: true,
        total: nodes.length,
        leaders: nodes,
      })
    );
  } catch (err: unknown) {
    const error = err as Error;
    console.error("[ADMIN-LEADERS-GET-ERROR]", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

/**
 * POST /api/admin/leaders
 * Appoint an existing supporter as a leader.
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
      return NextResponse.json({ success: false, error: "Only administrators can appoint leaders." }, { status: 403 });
    }

    const body = await req.json();
    const { supporterId, leadershipLevel, status, parentLeaderId, approvalNotes } = body;

    if (!supporterId || !leadershipLevel) {
      return NextResponse.json(
        { success: false, error: "supporterId and leadershipLevel are required fields." },
        { status: 400 }
      );
    }

    // 1. Verify supporter exists and is not already a leader
    const supporter = await prisma.supporter.findUnique({
      where: { id: supporterId },
      include: {
        leaderNode: true,
        accountAccesses: {
          where: { isActive: true },
          include: { user: true },
        },
      },
    });

    if (!supporter) {
      return NextResponse.json({ success: false, error: "Supporter profile not found." }, { status: 404 });
    }

    if (supporter.leaderNode) {
      return NextResponse.json(
        {
          success: false,
          error: `Supporter ${supporter.displayName} is already appointed as a leader (ID: ${supporter.leaderNode.id}, Status: ${supporter.leaderNode.status}).`,
        },
        { status: 409 }
      );
    }

    // 2. Prevent self-assigned leader roles (an admin cannot appoint themselves if they are that supporter, unless they already hold system ADMIN)
    const primaryUser = supporter.accountAccesses.find((a) => a.accessType === "PRIMARY_OWNER")?.user;
    if (primaryUser?.id === session.userId && !roles.includes("ADMIN")) {
      return NextResponse.json(
        { success: false, error: "Self-appointment of leadership positions is strictly prohibited." },
        { status: 403 }
      );
    }

    // 3. Verify parentLeaderId if supplied
    if (parentLeaderId) {
      const parent = await prisma.leaderNetworkNode.findUnique({
        where: { id: parentLeaderId },
      });
      if (!parent) {
        return NextResponse.json({ success: false, error: "Parent leader node not found." }, { status: 404 });
      }
    }

    const initialStatus: LeadershipStatus = status || "ACTIVE";
    const now = new Date();

    // 4. Create LeaderNetworkNode and history record transactionally
    const newLeader = await prisma.$transaction(async (tx) => {
      const node = await tx.leaderNetworkNode.create({
        data: {
          supporterId,
          leadershipLevel,
          status: initialStatus,
          parentLeaderId: parentLeaderId || null,
          proposedById: session.userId,
          approvedById: initialStatus === "ACTIVE" ? session.userId : null,
          approvedAt: initialStatus === "ACTIVE" ? now : null,
          approvalNotes: approvalNotes || null,
        },
        include: {
          supporter: {
            select: {
              id: true,
              displayName: true,
              contactPhoneE164: true,
            },
          },
          parentLeader: {
            select: {
              id: true,
              leadershipLevel: true,
              supporter: {
                select: { displayName: true },
              },
            },
          },
        },
      });

      // Record appointment in history ledger
      await tx.leaderHierarchyHistory.create({
        data: {
          leaderNodeId: node.id,
          previousParentId: null,
          newParentId: parentLeaderId || null,
          previousStatus: null,
          newStatus: initialStatus,
          changedByUserId: session.userId,
          reason: `Initial appointment as ${leadershipLevel}${approvalNotes ? `: ${approvalNotes}` : ""}`,
          effectiveFrom: now,
        },
      });

      // If devotee has a registered UserAccount, grant LEAD role if not already held
      if (primaryUser) {
        await tx.userRole.upsert({
          where: {
            userId_roleId: {
              userId: primaryUser.id,
              roleId: "LEAD",
            },
          },
          create: {
            userId: primaryUser.id,
            roleId: "LEAD",
            assignedBy: session.userId,
          },
          update: {},
        });
      }

      return node;
    });

    // 5. Audit Logging
    await recordAuditLog({
      actorUserId: session.userId,
      action: "LEADER_APPOINTED",
      targetEntity: "leader_network_nodes",
      targetId: newLeader.id,
      clientIp: req.headers.get("x-forwarded-for") || "127.0.0.1",
      sanitizedDiff: {
        supporterId,
        supporterName: newLeader.supporter.displayName,
        leadershipLevel,
        status: initialStatus,
        parentLeaderId: parentLeaderId || null,
        approvalNotes,
      },
    });

    return NextResponse.json(
      sanitizeBigInt({
        success: true,
        message: `Successfully appointed ${newLeader.supporter.displayName} as ${leadershipLevel}.`,
        leader: newLeader,
      }),
      { status: 201 }
    );
  } catch (err: unknown) {
    const error = err as Error;
    console.error("[ADMIN-LEADER-CREATE-ERROR]", error);

    // Check for PostgreSQL cycle trigger error
    if (error.message.includes("Leadership cycle error")) {
      return NextResponse.json(
        { success: false, error: "Circular hierarchy detected: " + error.message },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
