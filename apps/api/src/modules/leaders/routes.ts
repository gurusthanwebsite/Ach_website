import type { FastifyInstance } from "fastify";
import { prisma } from "../../lib/prisma";
import { getCurrentSession } from "../../lib/session";
import { sanitizeBigInt } from "../../lib/bigint";
import { recordAuditLog } from "../../lib/audit";
import { getSubtreeLeaderIds } from "../../lib/hierarchy";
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

export async function leaderRoutes(app: FastifyInstance) {
  // GET /api/leader/dashboard
  app.get("/api/leader/dashboard", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required" });
      }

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
        return reply.code(401).send({ success: false, error: "User account not found." });
      }

      const roles = user.userRoles.map((r) => r.roleId);
      const isGlobalAdmin = roles.includes("ADMIN");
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
                stateProvince: true,
                interests: {
                  where: { status: "ACTIVE" },
                  select: { interestId: true, category: { select: { id: true, displayName: true } } },
                },
              },
            },
            parentLeader: {
              select: {
                id: true,
                leadershipLevel: true,
                supporter: { select: { displayName: true, contactPhoneE164: true } },
              },
            },
          },
        });
      }

      if (!leaderNode && !isGlobalAdmin) {
        return reply.code(403).send({
          success: false,
          error: "Access denied. Your profile is not registered as an appointed Leader in the sanctuary network.",
        });
      }

      if (leaderNode && leaderNode.status !== "ACTIVE" && !isGlobalAdmin) {
        return reply.code(403).send({
          success: false,
          error: `Leader access restricted. Your leadership status is currently ${leaderNode.status}.`,
        });
      }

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
        return reply.send({
          success: true,
          isLeader: false,
          message: "No active leadership assignments exist in the sanctuary network yet.",
          network: null,
        });
      }

      const subtreeLeaderIds = await getSubtreeLeaderIds(scopedLeaderId, true);
      const directChildLeaderIds = await prisma.leaderNetworkNode
        .findMany({ where: { parentLeaderId: scopedLeaderId }, select: { id: true } })
        .then((rows) => rows.map((r) => r.id));

      const [
        directChildLeaders,
        directSupporters,
        allSubtreeSupporters,
        sevaCategoryCounts,
        coordinatedVolunteers,
        assignedSevaTasks,
      ] = await Promise.all([
        prisma.leaderNetworkNode.findMany({
          where: { parentLeaderId: scopedLeaderId },
          include: {
            supporter: {
              select: { id: true, displayName: true, contactPhoneE164: true, city: true, stateProvince: true },
            },
            supporterLinks: {
              where: { status: "ACTIVE" },
              include: {
                supporter: {
                  select: { id: true, displayName: true, contactPhoneE164: true, city: true, stateProvince: true },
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
        prisma.supporterLeaderRelationship.findMany({
          where: { leaderNodeId: scopedLeaderId, status: "ACTIVE" },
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
        prisma.supporterLeaderRelationship.findMany({
          where: { leaderNodeId: { in: subtreeLeaderIds }, status: "ACTIVE" },
          select: {
            supporterId: true,
            relationshipType: true,
            isPrimary: true,
            supporter: {
              select: {
                id: true,
                createdAt: true,
                interests: { where: { status: "ACTIVE" }, select: { interestId: true } },
              },
            },
          },
        }),
        prisma.interestCategory.findMany({
          where: { isActive: true },
          select: { id: true, displayName: true },
        }),
        prisma.eventVolunteer.findMany({
          where: { assignedLeaderId: { in: subtreeLeaderIds } },
          include: {
            event: { select: { id: true, title: true, slug: true, startDate: true, status: true } },
            assignedTasks: { select: { id: true, title: true, status: true } },
          },
          orderBy: { createdAt: "desc" },
        }),
        prisma.sevaActivity.findMany({
          where: { assignedLeaderId: { in: subtreeLeaderIds } },
          include: {
            event: { select: { id: true, title: true, slug: true, startDate: true } },
            assignedVolunteer: { select: { id: true, volunteerName: true, contactPhone: true, sevaArea: true } },
          },
          orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
        }),
      ]);

      const uniqueSupporterIds = new Set(allSubtreeSupporters.map((s) => s.supporterId));
      const totalSubtreeSupporters = uniqueSupporterIds.size;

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

      if (!leaderNode.referralCode) {
        const generatedCode = `GL-${leaderNode.id.slice(0, 8).toUpperCase()}`;
        await prisma.leaderNetworkNode.update({
          where: { id: leaderNode.id },
          data: { referralCode: generatedCode },
        });
        leaderNode.referralCode = generatedCode;
      }

      const [notifications, unreadNotificationsCount, treeEventRegs] = await Promise.all([
        prisma.notification.findMany({
          where: { userId: user.id },
          orderBy: { createdAt: "desc" },
          take: 30,
        }),
        prisma.notification.count({
          where: { userId: user.id, isRead: false },
        }),
        prisma.eventRegistration.findMany({
          where: {
            supporter: {
              leaderLinks: {
                some: { leaderNodeId: { in: subtreeLeaderIds }, status: "ACTIVE" },
              },
            },
            status: { in: ["CONFIRMED", "ATTENDED"] },
          },
          select: {
            eventId: true,
            attendeeCount: true,
            event: {
              select: { id: true, title: true, slug: true, startDate: true, status: true },
            },
          },
        }),
      ]);

      const eventRegCountMap = new Map<
        string,
        { eventId: string; title: string; slug: string; startDate: Date; status: string; registrationCount: number; attendeeCount: number }
      >();
      for (const r of treeEventRegs) {
        const cur = eventRegCountMap.get(r.eventId);
        if (cur) {
          cur.registrationCount += 1;
          cur.attendeeCount += r.attendeeCount;
        } else {
          eventRegCountMap.set(r.eventId, {
            eventId: r.event.id,
            title: r.event.title,
            slug: r.event.slug,
            startDate: r.event.startDate,
            status: r.event.status,
            registrationCount: 1,
            attendeeCount: r.attendeeCount,
          });
        }
      }
      const eventRegistrationsSummary = Array.from(eventRegCountMap.values()).sort(
        (a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime()
      );

      return reply.send(
        sanitizeBigInt({
          success: true,
          leaderProfile: {
            id: leaderNode.id,
            leadershipLevel: leaderNode.leadershipLevel,
            status: leaderNode.status,
            approvedAt: leaderNode.approvedAt,
            referralCode: leaderNode.referralCode,
            supporter: leaderNode.supporter,
            parentLeader: leaderNode.parentLeader,
          },
          notifications,
          unreadNotificationsCount,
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
          coordinatedEvents: Array.from(coordinatedEventMap.values()),
          coordinatedVolunteers,
          assignedSevaTasks,
          eventRegistrationsSummary,
        })
      );
    } catch (err: unknown) {
      const error = err as Error;
      console.error("[LEADER-DASHBOARD-ERROR]", error);
      return reply.code(500).send({ success: false, error: error.message });
    }
  });

  // GET /api/leader/supporters
  app.get("/api/leader/supporters", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required" });
      }

      const ctx = await resolveLeaderContext(session.userId);
      if ("error" in ctx && ctx.error) {
        return reply.code(ctx.status).send({ success: false, error: ctx.error });
      }
      if (!("user" in ctx)) {
        return reply.code(403).send({ success: false, error: "Access denied." });
      }

      const query = (request.query || {}) as Record<string, string | undefined>;
      const search = query.search?.trim() || "";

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
        select: { id: true, displayName: true, contactPhoneE164: true, city: true, stateProvince: true },
      });

      return reply.send(sanitizeBigInt({ success: true, users }));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load registered users";
      return reply.code(500).send({ success: false, error: msg });
    }
  });

  // POST /api/leader/supporters
  app.post("/api/leader/supporters", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required" });
      }

      const ctx = await resolveLeaderContext(session.userId);
      if ("error" in ctx && ctx.error) {
        return reply.code(ctx.status).send({ success: false, error: ctx.error });
      }
      if (!("user" in ctx)) {
        return reply.code(403).send({ success: false, error: "Access denied." });
      }

      const body = (request.body || {}) as Record<string, unknown>;
      const supporterId = body.supporterId as string | undefined;
      const leaderNodeId = body.leaderNodeId as string | undefined;
      const relationshipType = (body.relationshipType as string) || "SEVA_COORDINATOR";
      const isPrimary = body.isPrimary !== undefined ? body.isPrimary : true;
      const notes = body.notes as string | undefined;

      if (!supporterId) {
        return reply.code(400).send({ success: false, error: "Please select a registered user." });
      }

      const targetLeaderNodeId = leaderNodeId || ctx.leaderNode?.id;
      if (!targetLeaderNodeId) {
        return reply.code(400).send({ success: false, error: "Target leader node is required." });
      }

      if (!ctx.isAdmin && ctx.leaderNode) {
        const allowedNodeIds = await getSubtreeLeaderIds(ctx.leaderNode.id, true);
        if (!allowedNodeIds.includes(targetLeaderNodeId)) {
          return reply.code(403).send({
            success: false,
            error: "Forbidden. Leaders can only assign supporters within their own tree.",
          });
        }
      }

      const relType = Object.values(SupporterLeaderRelationType).includes(relationshipType as SupporterLeaderRelationType)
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
        return reply.code(404).send({ success: false, error: "Registered user profile not found." });
      }
      if (!targetLeader) {
        return reply.code(404).send({ success: false, error: "Target leader node not found." });
      }

      if (targetLeader.supporterId === supporterId) {
        return reply.code(400).send({
          success: false,
          error: "A leader cannot be assigned as a supporter under themselves.",
        });
      }

      const existingActive = await prisma.supporterLeaderRelationship.findFirst({
        where: { supporterId, leaderNodeId: targetLeaderNodeId, relationshipType: relType, status: "ACTIVE" },
      });

      if (existingActive) {
        return reply.code(409).send({
          success: false,
          error: `${supporter.displayName} is already assigned to ${targetLeader.supporter.displayName}.`,
        });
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
        sanitizedDiff: { supporterId, leaderNodeId: targetLeaderNodeId, relationshipType: relType },
      });

      return reply.code(201).send(
        sanitizeBigInt({
          success: true,
          message: `${supporter.displayName} assigned under ${targetLeader.supporter.displayName}.`,
          relationship,
        })
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to assign supporter";
      return reply.code(500).send({ success: false, error: msg });
    }
  });

  // POST /api/leader/supporters/:relationshipId/unassign
  app.post("/api/leader/supporters/:relationshipId/unassign", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required" });
      }

      const ctx = await resolveLeaderContext(session.userId);
      if ("error" in ctx) {
        return reply.code(ctx.status || 403).send({ success: false, error: ctx.error });
      }

      const { relationshipId } = request.params as { relationshipId: string };
      const rel = await prisma.supporterLeaderRelationship.findUnique({
        where: { id: relationshipId },
        include: { supporter: { select: { displayName: true } } },
      });

      if (!rel || rel.status !== "ACTIVE") {
        return reply.code(404).send({ success: false, error: "Active supporter relationship not found." });
      }

      if (!ctx.isAdmin) {
        const subtreeIds = ctx.leaderNode ? await getSubtreeLeaderIds(ctx.leaderNode.id, true) : [];
        if (!subtreeIds.includes(rel.leaderNodeId)) {
          return reply.code(403).send({ success: false, error: "You can only unassign supporters in your leadership tree." });
        }
      }

      const updated = await prisma.supporterLeaderRelationship.update({
        where: { id: relationshipId },
        data: {
          status: "INACTIVE",
          isPrimary: false,
          concludedAt: new Date(),
        },
      });

      await recordAuditLog({
        actorUserId: session.userId,
        action: "SUPPORTER_LEADER_UNASSIGNED",
        targetEntity: "supporter_leader_relationships",
        targetId: relationshipId,
        sanitizedDiff: {
          supporterId: rel.supporterId,
          supporterName: rel.supporter.displayName,
          leaderNodeId: rel.leaderNodeId,
        },
      });

      return reply.send(
        sanitizeBigInt({
          success: true,
          message: `${rel.supporter.displayName} has been unassigned.`,
          relationship: updated,
        })
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to unassign supporter";
      return reply.code(500).send({ success: false, error: msg });
    }
  });

  // PATCH /api/leader/notifications/read
  app.patch("/api/leader/notifications/read", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required" });
      }

      const body = (request.body || {}) as { notificationId?: string };
      if (body.notificationId) {
        await prisma.notification.updateMany({
          where: { id: body.notificationId, userId: session.userId },
          data: { isRead: true },
        });
      } else {
        await prisma.notification.updateMany({
          where: { userId: session.userId, isRead: false },
          data: { isRead: true },
        });
      }

      return reply.send({ success: true });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to mark notifications read";
      return reply.code(500).send({ success: false, error: msg });
    }
  });
}
