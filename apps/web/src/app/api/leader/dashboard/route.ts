import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/session";
import { sanitizeBigInt } from "@/lib/bigint";
import { getSubtreeLeaderIds } from "@/lib/hierarchy";

/**
 * GET /api/leader/dashboard
 * Server-restricted dashboard for appointed leaders.
 * Enforces strict boundary: Leader can only view their own assigned reporting network,
 * downstream child leaders, and assigned supporters. No lateral access to other leaders' data.
 */
export async function GET() {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Authentication required" }, { status: 401 });
    }

    // 1. Identify User and linked Supporter Profile
    const user = await prisma.userAccount.findUnique({
      where: { id: session.userId, isActive: true },
      include: {
        userRoles: true,
        supporterAccesses: {
          where: { isActive: true },
          include: { supporter: true },
        },
      },
    });

    if (!user) {
      return NextResponse.json({ success: false, error: "User account not found." }, { status: 401 });
    }

    const roles = user.userRoles.map((r) => r.roleId);
    const isGlobalAdmin = roles.includes("ADMIN");

    // 2. Resolve Leader Network Node
    const primaryAccess = user.supporterAccesses.find((a) => a.accessType === "PRIMARY_OWNER");
    const supporterId = primaryAccess?.supporterId;

    let leaderNode = null;
    if (supporterId) {
      leaderNode = await prisma.leaderNetworkNode.findUnique({
        where: { supporterId },
        include: {
          supporter: {
            select: {
              id: true,
              displayName: true,
              contactPhoneE164: true,
              city: true,
            },
          },
          parentLeader: {
            select: {
              id: true,
              leadershipLevel: true,
              supporter: {
                select: {
                  displayName: true,
                  contactPhoneE164: true,
                },
              },
            },
          },
        },
      });
    }

    // If user is neither an active appointed leader nor a global admin, deny access
    if (!leaderNode && !isGlobalAdmin) {
      return NextResponse.json(
        {
          success: false,
          error: "Access denied. Your profile is not registered as an appointed Leader in the sanctuary network.",
        },
        { status: 403 }
      );
    }

    // If global admin without personal leader node, find the Sanctuary Lead or root node as reference
    let scopedLeaderId = leaderNode?.id;
    if (!scopedLeaderId && isGlobalAdmin) {
      const rootLead = await prisma.leaderNetworkNode.findFirst({
        where: { parentLeaderId: null, status: "ACTIVE" },
        include: {
          supporter: { select: { id: true, displayName: true, contactPhoneE164: true, city: true } },
        },
      });
      scopedLeaderId = rootLead?.id;
      leaderNode = rootLead as typeof leaderNode;
    }

    if (!scopedLeaderId || !leaderNode) {
      return NextResponse.json(
        {
          success: true,
          isLeader: false,
          message: "No active leadership assignments exist in the sanctuary network yet.",
          network: null,
        }
      );
    }

    // 3. Compute strict Subtree Leader IDs (Leader + all indirect descendant leaders)
    const subtreeLeaderIds = await getSubtreeLeaderIds(scopedLeaderId, true);
    const directChildLeaderIds = await prisma.leaderNetworkNode.findMany({
      where: { parentLeaderId: scopedLeaderId },
      select: { id: true },
    }).then((rows) => rows.map((r) => r.id));

    // 4. Fetch Network Details (strictly scoped)
    const [
      directChildLeaders,
      directSupporters,
      allSubtreeSupporters,
      sevaCategoryCounts,
      coordinatedVolunteers,
      assignedSevaTasks,
    ] = await Promise.all([
      // Direct child leaders (Sub-Leaders) with their assigned supporters for Tree view
      prisma.leaderNetworkNode.findMany({
        where: { parentLeaderId: scopedLeaderId },
        include: {
          supporter: {
            select: {
              id: true,
              displayName: true,
              contactPhoneE164: true,
              city: true,
              stateProvince: true,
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
                  city: true,
                  stateProvince: true,
                },
              },
            },
            orderBy: [{ isPrimary: "desc" }, { establishedAt: "desc" }],
          },
          _count: {
            select: {
              childLeaders: true,
              supporterLinks: { where: { status: "ACTIVE" } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),

      // Direct supporters assigned to THIS leader
      prisma.supporterLeaderRelationship.findMany({
        where: {
          leaderNodeId: scopedLeaderId,
          status: "ACTIVE",
        },
        include: {
          supporter: {
            select: {
              id: true,
              displayName: true,
              contactPhoneE164: true,
              contactEmail: true,
              city: true,
              stateProvince: true,
              createdAt: true,
              interests: {
                where: { status: "ACTIVE" },
                include: { category: { select: { displayName: true } } },
              },
            },
          },
        },
        orderBy: [{ isPrimary: "desc" }, { establishedAt: "desc" }],
      }),

      // All supporters assigned across the entire subtree (direct + indirect)
      prisma.supporterLeaderRelationship.findMany({
        where: {
          leaderNodeId: { in: subtreeLeaderIds },
          status: "ACTIVE",
        },
        select: {
          supporterId: true,
          relationshipType: true,
          isPrimary: true,
          supporter: {
            select: {
              id: true,
              createdAt: true,
              interests: {
                where: { status: "ACTIVE" },
                select: { interestId: true },
              },
            },
          },
        },
      }),

      // Active seva disciplines in the database
      prisma.interestCategory.findMany({
        where: { isActive: true },
        select: { id: true, displayName: true },
      }),

      // Phase 9: Coordinated Volunteers under this leader's supervision
      prisma.eventVolunteer.findMany({
        where: { assignedLeaderId: { in: subtreeLeaderIds } },
        include: {
          event: {
            select: { id: true, title: true, slug: true, startDate: true, status: true },
          },
          assignedTasks: {
            select: { id: true, title: true, status: true },
          },
        },
        orderBy: { createdAt: "desc" },
      }),

      // Phase 9: Seva Tasks assigned to this leader's node
      prisma.sevaActivity.findMany({
        where: { assignedLeaderId: { in: subtreeLeaderIds } },
        include: {
          event: {
            select: { id: true, title: true, slug: true, startDate: true },
          },
          assignedVolunteer: {
            select: { id: true, volunteerName: true, contactPhone: true, sevaArea: true },
          },
        },
        orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
      }),
    ]);

    // Distinct unique supporters across subtree
    const uniqueSupporterIds = new Set(allSubtreeSupporters.map((s) => s.supporterId));
    const totalSubtreeSupporters = uniqueSupporterIds.size;

    // Seva participation counts in this leader's subtree
    const sevaTally: Record<string, number> = {};
    for (const link of allSubtreeSupporters) {
      for (const interest of link.supporter.interests) {
        sevaTally[interest.interestId] = (sevaTally[interest.interestId] || 0) + 1;
      }
    }

    const sevaDistribution = sevaCategoryCounts.map((cat) => ({
      id: cat.id,
      name: cat.displayName,
      count: sevaTally[cat.id] || 0,
      percentage: totalSubtreeSupporters > 0 ? Math.round(((sevaTally[cat.id] || 0) / totalSubtreeSupporters) * 100) : 0,
    }));

    // Extract unique events coordinated by this leader
    const coordinatedEventMap = new Map();
    for (const v of coordinatedVolunteers) {
      if (v.event && !coordinatedEventMap.has(v.event.id)) {
        coordinatedEventMap.set(v.event.id, v.event);
      }
    }
    for (const t of assignedSevaTasks) {
      if (t.event && !coordinatedEventMap.has(t.event.id)) {
        coordinatedEventMap.set(t.event.id, t.event);
      }
    }
    const coordinatedEvents = Array.from(coordinatedEventMap.values());

    return NextResponse.json(
      sanitizeBigInt({
        success: true,
        leaderProfile: {
          id: leaderNode.id,
          leadershipLevel: leaderNode.leadershipLevel,
          status: leaderNode.status,
          approvedAt: leaderNode.approvedAt,
          supporter: leaderNode.supporter,
          parentLeader: leaderNode.parentLeader,
        },
        metrics: {
          directChildLeadersCount: directChildLeaderIds.length,
          totalSubtreeLeadersCount: subtreeLeaderIds.length - 1,
          directSupportersCount: directSupporters.length,
          totalSubtreeSupportersCount: totalSubtreeSupporters,
          totalCoordinatedVolunteers: coordinatedVolunteers.length,
          checkedInVolunteersCount: coordinatedVolunteers.filter((v) => v.status === "CHECKED_IN").length,
          totalAssignedTasks: assignedSevaTasks.length,
          completedTasksCount: assignedSevaTasks.filter((t) => t.status === "COMPLETED").length,
          pendingTasksCount: assignedSevaTasks.filter((t) => t.status === "PENDING" || t.status === "IN_PROGRESS").length,
        },
        directSupporters: directSupporters.map((r) => ({
          relationshipId: r.id,
          relationshipType: r.relationshipType,
          isPrimary: r.isPrimary,
          establishedAt: r.establishedAt,
          notes: r.notes,
          supporter: r.supporter,
        })),
        childLeaders: directChildLeaders,
        sevaDistribution,
        coordinatedEvents,
        coordinatedVolunteers,
        assignedSevaTasks,
      })
    );
  } catch (err: unknown) {
    const error = err as Error;
    console.error("[LEADER-DASHBOARD-ERROR]", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
