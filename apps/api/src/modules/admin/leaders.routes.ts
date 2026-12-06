import type { FastifyInstance } from "fastify";
import { prisma } from "../../lib/prisma";
import { getCurrentSession } from "../../lib/session";
import { sanitizeBigInt } from "../../lib/bigint";
import { recordAuditLog } from "../../lib/audit";
import { checkHierarchyCycle, buildHierarchyTree, type FlatLeaderNode } from "../../lib/hierarchy";
import { getClientIp } from "../../middleware/auth";
import {
  Prisma,
  LeadershipLevel,
  LeadershipStatus,
  SupporterLeaderRelationType,
  RelationStatus,
} from "@prisma/client";

export async function adminLeaderRoutes(app: FastifyInstance) {
  // GET /api/admin/leaders
  app.get("/api/admin/leaders", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required" });
      }

      const user = await prisma.userAccount.findUnique({
        where: { id: session.userId, isActive: true },
        include: { userRoles: true },
      });
      const roles = user?.userRoles.map((r) => r.roleId) || [];
      if (!roles.includes("ADMIN") && !roles.includes("LEAD")) {
        return reply.code(403).send({ success: false, error: "Requires ADMIN or LEAD role" });
      }

      const query = (request.query || {}) as Record<string, string | undefined>;
      const search = query.search?.trim() || "";
      const level = query.level?.trim() as LeadershipLevel | undefined;
      const status = query.status?.trim() as LeadershipStatus | undefined;
      const asTree = query.tree === "true";

      const where: Prisma.LeaderNetworkNodeWhereInput = {};
      if (level) where.leadershipLevel = level;
      if (status) where.status = status;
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
              supporter: { select: { displayName: true, contactPhoneE164: true } },
            },
          },
          _count: {
            select: {
              childLeaders: true,
              supporterLinks: { where: { status: "ACTIVE" } },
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
                      select: { id: true, displayName: true, contactPhoneE164: true, city: true },
                    },
                  },
                  orderBy: [{ isPrimary: "desc" as const }, { establishedAt: "desc" as const }],
                },
              }
            : {}),
        },
      });

      if (asTree) {
        const tree = buildHierarchyTree(nodes as unknown as FlatLeaderNode[]);
        return reply.send(sanitizeBigInt({ success: true, total: nodes.length, tree }));
      }

      return reply.send(sanitizeBigInt({ success: true, total: nodes.length, leaders: nodes }));
    } catch (err: unknown) {
      const error = err as Error;
      console.error("[ADMIN-LEADERS-GET-ERROR]", error);
      return reply.code(500).send({ success: false, error: error.message });
    }
  });

  // POST /api/admin/leaders
  app.post("/api/admin/leaders", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required" });
      }

      const user = await prisma.userAccount.findUnique({
        where: { id: session.userId, isActive: true },
        include: { userRoles: true },
      });
      const roles = user?.userRoles.map((r) => r.roleId) || [];
      if (!roles.includes("ADMIN") && !roles.includes("LEAD")) {
        return reply.code(403).send({ success: false, error: "Only administrators can appoint leaders." });
      }

      const body = (request.body || {}) as Record<string, unknown>;
      const supporterId = body.supporterId as string | undefined;
      const leadershipLevel = body.leadershipLevel as LeadershipLevel | undefined;
      const status = body.status as LeadershipStatus | undefined;
      const parentLeaderId = body.parentLeaderId as string | undefined;
      const approvalNotes = body.approvalNotes as string | undefined;

      if (!supporterId || !leadershipLevel) {
        return reply.code(400).send({
          success: false,
          error: "supporterId and leadershipLevel are required fields.",
        });
      }

      const supporter = await prisma.supporter.findUnique({
        where: { id: supporterId },
        include: {
          leaderNode: true,
          accountAccesses: { where: { isActive: true }, include: { user: true } },
        },
      });

      if (!supporter) {
        return reply.code(404).send({ success: false, error: "Supporter profile not found." });
      }

      if (supporter.leaderNode) {
        return reply.code(409).send({
          success: false,
          error: `Supporter ${supporter.displayName} is already appointed as a leader (ID: ${supporter.leaderNode.id}, Status: ${supporter.leaderNode.status}).`,
        });
      }

      const primaryUser = supporter.accountAccesses.find((a) => a.accessType === "PRIMARY_OWNER")?.user;
      if (primaryUser?.id === session.userId && !roles.includes("ADMIN")) {
        return reply.code(403).send({
          success: false,
          error: "Self-appointment of leadership positions is strictly prohibited.",
        });
      }

      if (parentLeaderId) {
        const parent = await prisma.leaderNetworkNode.findUnique({ where: { id: parentLeaderId } });
        if (!parent) {
          return reply.code(404).send({ success: false, error: "Parent leader node not found." });
        }
      }

      const initialStatus: LeadershipStatus = status || "ACTIVE";
      const now = new Date();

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
            supporter: { select: { id: true, displayName: true, contactPhoneE164: true } },
            parentLeader: {
              select: { id: true, leadershipLevel: true, supporter: { select: { displayName: true } } },
            },
          },
        });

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

        if (primaryUser) {
          await tx.userRole.upsert({
            where: { userId_roleId: { userId: primaryUser.id, roleId: "LEAD" } },
            create: { userId: primaryUser.id, roleId: "LEAD", assignedBy: session.userId },
            update: {},
          });
        }

        return node;
      });

      await recordAuditLog({
        actorUserId: session.userId,
        action: "LEADER_APPOINTED",
        targetEntity: "leader_network_nodes",
        targetId: newLeader.id,
        clientIp: getClientIp(request),
        sanitizedDiff: {
          supporterId,
          supporterName: newLeader.supporter.displayName,
          leadershipLevel,
          status: initialStatus,
          parentLeaderId: parentLeaderId || null,
          approvalNotes,
        },
      });

      return reply.code(201).send(
        sanitizeBigInt({
          success: true,
          message: `Successfully appointed ${newLeader.supporter.displayName} as ${leadershipLevel}.`,
          leader: newLeader,
        })
      );
    } catch (err: unknown) {
      const error = err as Error;
      console.error("[ADMIN-LEADER-CREATE-ERROR]", error);
      if (error.message.includes("Leadership cycle error")) {
        return reply.code(400).send({
          success: false,
          error: "Circular hierarchy detected: " + error.message,
        });
      }
      return reply.code(500).send({ success: false, error: error.message });
    }
  });

  // GET /api/admin/leaders/:id
  app.get("/api/admin/leaders/:id", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required" });
      }

      const { id } = request.params as { id: string };

      const leader = await prisma.leaderNetworkNode.findUnique({
        where: { id },
        include: {
          supporter: {
            include: { interests: { where: { status: "ACTIVE" }, include: { category: true } } },
          },
          parentLeader: {
            include: { supporter: { select: { id: true, displayName: true, contactPhoneE164: true } } },
          },
          childLeaders: {
            include: {
              supporter: { select: { id: true, displayName: true, contactPhoneE164: true, city: true } },
              _count: { select: { supporterLinks: { where: { status: "ACTIVE" } } } },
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
                  interests: { where: { status: "ACTIVE" }, include: { category: { select: { displayName: true } } } },
                },
              },
            },
          },
          historyEvents: {
            orderBy: { effectiveFrom: "desc" },
            take: 20,
            include: {
              changedBy: {
                select: { id: true, phoneAssociations: { where: { isPrimary: true }, select: { phoneE164: true } } },
              },
              previousParent: {
                select: { id: true, leadershipLevel: true, supporter: { select: { displayName: true } } },
              },
              newParent: {
                select: { id: true, leadershipLevel: true, supporter: { select: { displayName: true } } },
              },
            },
          },
        },
      });

      if (!leader) {
        return reply.code(404).send({ success: false, error: "Leader not found." });
      }

      return reply.send(sanitizeBigInt({ success: true, leader }));
    } catch (err: unknown) {
      const error = err as Error;
      console.error("[ADMIN-LEADER-GET-ID-ERROR]", error);
      return reply.code(500).send({ success: false, error: error.message });
    }
  });

  // PATCH /api/admin/leaders/:id
  app.patch("/api/admin/leaders/:id", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required" });
      }

      const user = await prisma.userAccount.findUnique({
        where: { id: session.userId, isActive: true },
        include: { userRoles: true },
      });
      const roles = user?.userRoles.map((r) => r.roleId) || [];
      if (!roles.includes("ADMIN") && !roles.includes("LEAD")) {
        return reply.code(403).send({ success: false, error: "Requires administrative privileges." });
      }

      const { id } = request.params as { id: string };
      const body = (request.body || {}) as Record<string, unknown>;
      const status = body.status as LeadershipStatus | undefined;
      const parentLeaderId = body.parentLeaderId as string | null | undefined;
      const leadershipLevel = body.leadershipLevel as LeadershipLevel | undefined;
      const reason = body.reason as string | undefined;
      const approvalNotes = body.approvalNotes as string | undefined;

      const existing = await prisma.leaderNetworkNode.findUnique({
        where: { id },
        include: { supporter: { select: { id: true, displayName: true } } },
      });

      if (!existing) {
        return reply.code(404).send({ success: false, error: "Leader node not found." });
      }

      const isParentChanging = parentLeaderId !== undefined && parentLeaderId !== existing.parentLeaderId;
      if (isParentChanging && parentLeaderId !== null) {
        const cycleCheck = await checkHierarchyCycle(id, parentLeaderId);
        if (cycleCheck.isCycle) {
          return reply.code(400).send({
            success: false,
            error: cycleCheck.error || "Circular hierarchy error: Assigning this parent would create a reporting cycle.",
          });
        }
      }

      const now = new Date();
      const isStatusChanging = Boolean(status && status !== existing.status);
      const targetStatus: LeadershipStatus = status || existing.status;
      const targetParentId = parentLeaderId !== undefined ? parentLeaderId : existing.parentLeaderId;
      const targetLevel: LeadershipLevel = leadershipLevel || existing.leadershipLevel;

      const updatedLeader = await prisma.$transaction(async (tx) => {
        const updateData: Record<string, unknown> = {
          status: targetStatus,
          parentLeaderId: targetParentId,
          leadershipLevel: targetLevel,
        };

        if (approvalNotes !== undefined) updateData.approvalNotes = approvalNotes;
        if (targetStatus === "RETIRED" && existing.status !== "RETIRED") updateData.retiredAt = now;
        else if (targetStatus === "ACTIVE" && existing.status !== "ACTIVE") {
          updateData.approvedAt = now;
          updateData.approvedById = session.userId;
        }

        const updated = await tx.leaderNetworkNode.update({
          where: { id },
          data: updateData,
          include: {
            supporter: { select: { displayName: true } },
            parentLeader: {
              select: { id: true, leadershipLevel: true, supporter: { select: { displayName: true } } },
            },
          },
        });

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

      await recordAuditLog({
        actorUserId: session.userId,
        action: isParentChanging ? "LEADER_HIERARCHY_REASSIGNED" : "LEADER_STATUS_UPDATED",
        targetEntity: "leader_network_nodes",
        targetId: id,
        clientIp: getClientIp(request),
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

      return reply.send(
        sanitizeBigInt({
          success: true,
          message: `Leader ${existing.supporter.displayName} updated successfully.`,
          leader: updatedLeader,
        })
      );
    } catch (err: unknown) {
      const error = err as Error;
      console.error("[ADMIN-LEADER-PATCH-ERROR]", error);
      if (error.message.includes("Leadership cycle error")) {
        return reply.code(400).send({
          success: false,
          error: "Acyclic integrity violation: " + error.message,
        });
      }
      return reply.code(500).send({ success: false, error: error.message });
    }
  });

  // GET /api/admin/leaders/:id/history
  app.get("/api/admin/leaders/:id/history", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required" });
      }

      const { id } = request.params as { id: string };

      const history = await prisma.leaderHierarchyHistory.findMany({
        where: { leaderNodeId: id },
        orderBy: { effectiveFrom: "desc" },
        include: {
          changedBy: {
            select: { id: true, phoneAssociations: { where: { isPrimary: true }, select: { phoneE164: true } } },
          },
          previousParent: {
            select: { id: true, leadershipLevel: true, supporter: { select: { displayName: true } } },
          },
          newParent: {
            select: { id: true, leadershipLevel: true, supporter: { select: { displayName: true } } },
          },
        },
      });

      return reply.send(sanitizeBigInt({ success: true, total: history.length, history }));
    } catch (err: unknown) {
      const error = err as Error;
      console.error("[ADMIN-LEADER-HISTORY-ERROR]", error);
      return reply.code(500).send({ success: false, error: error.message });
    }
  });

  // GET /api/admin/relationships
  app.get("/api/admin/relationships", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required" });
      }

      const query = (request.query || {}) as Record<string, string | undefined>;
      const supporterId = query.supporterId || undefined;
      const leaderNodeId = query.leaderNodeId || undefined;
      const status = query.status as RelationStatus | undefined;
      const relationshipType = query.type as SupporterLeaderRelationType | undefined;
      const search = query.search?.trim() || "";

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
            select: { id: true, displayName: true, contactPhoneE164: true, contactEmail: true, city: true, stateProvince: true },
          },
          leaderNode: {
            select: {
              id: true,
              leadershipLevel: true,
              status: true,
              supporter: { select: { id: true, displayName: true, contactPhoneE164: true } },
            },
          },
        },
      });

      return reply.send(sanitizeBigInt({ success: true, total: relationships.length, relationships }));
    } catch (err: unknown) {
      const error = err as Error;
      console.error("[ADMIN-RELATIONSHIPS-GET-ERROR]", error);
      return reply.code(500).send({ success: false, error: error.message });
    }
  });

  // POST /api/admin/relationships
  app.post("/api/admin/relationships", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required" });
      }

      const user = await prisma.userAccount.findUnique({
        where: { id: session.userId, isActive: true },
        include: { userRoles: true },
      });
      const roles = user?.userRoles.map((r) => r.roleId) || [];
      if (!roles.includes("ADMIN") && !roles.includes("LEAD")) {
        return reply.code(403).send({ success: false, error: "Requires ADMIN or LEAD role." });
      }

      const body = (request.body || {}) as Record<string, unknown>;
      const supporterId = body.supporterId as string | undefined;
      const leaderNodeId = body.leaderNodeId as string | undefined;
      const relationshipType = body.relationshipType as SupporterLeaderRelationType | undefined;
      const isPrimary = body.isPrimary;
      const notes = body.notes as string | undefined;

      if (!supporterId || !leaderNodeId || !relationshipType) {
        return reply.code(400).send({
          success: false,
          error: "supporterId, leaderNodeId, and relationshipType are required.",
        });
      }

      const [supporter, leader] = await Promise.all([
        prisma.supporter.findUnique({ where: { id: supporterId } }),
        prisma.leaderNetworkNode.findUnique({
          where: { id: leaderNodeId },
          include: { supporter: { select: { displayName: true } } },
        }),
      ]);

      if (!supporter) {
        return reply.code(404).send({ success: false, error: "Supporter profile not found." });
      }
      if (!leader) {
        return reply.code(404).send({ success: false, error: "Leader node not found." });
      }

      if (leader.supporterId === supporterId) {
        return reply.code(400).send({
          success: false,
          error: "A leader cannot be assigned as a supporter mentor/coordinator to themselves.",
        });
      }

      const existingActive = await prisma.supporterLeaderRelationship.findFirst({
        where: { supporterId, leaderNodeId, relationshipType, status: "ACTIVE" },
      });

      if (existingActive) {
        return reply.code(409).send({
          success: false,
          error: `An active ${relationshipType} relationship already exists between ${supporter.displayName} and Leader ${leader.supporter.displayName}.`,
        });
      }

      const shouldBePrimary = Boolean(isPrimary);
      const now = new Date();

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
            leaderNodeId,
            relationshipType,
            isPrimary: shouldBePrimary,
            status: "ACTIVE",
            notes: notes || null,
            establishedAt: now,
          },
          include: {
            supporter: { select: { displayName: true, contactPhoneE164: true } },
            leaderNode: { include: { supporter: { select: { displayName: true } } } },
          },
        });
      });

      await recordAuditLog({
        actorUserId: session.userId,
        action: "SUPPORTER_LEADER_RELATIONSHIP_ESTABLISHED",
        targetEntity: "supporter_leader_relationships",
        targetId: relationship.id,
        clientIp: getClientIp(request),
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

      return reply.code(201).send(
        sanitizeBigInt({
          success: true,
          message: `Assigned ${supporter.displayName} to Leader ${leader.supporter.displayName} as ${relationshipType}.`,
          relationship,
        })
      );
    } catch (err: unknown) {
      const error = err as Error;
      console.error("[ADMIN-RELATIONSHIP-POST-ERROR]", error);
      return reply.code(500).send({ success: false, error: error.message });
    }
  });

  // PATCH /api/admin/relationships
  app.patch("/api/admin/relationships", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required" });
      }

      const user = await prisma.userAccount.findUnique({
        where: { id: session.userId, isActive: true },
        include: { userRoles: true },
      });
      const roles = user?.userRoles.map((r) => r.roleId) || [];
      if (!roles.includes("ADMIN") && !roles.includes("LEAD")) {
        return reply.code(403).send({ success: false, error: "Requires ADMIN or LEAD role." });
      }

      const body = (request.body || {}) as Record<string, unknown>;
      const id = body.id as string | undefined;
      const status = body.status as RelationStatus | undefined;
      const isPrimary = body.isPrimary as boolean | undefined;
      const notes = body.notes as string | undefined;

      if (!id) {
        return reply.code(400).send({ success: false, error: "Relationship ID is required." });
      }

      const existing = await prisma.supporterLeaderRelationship.findUnique({
        where: { id },
        include: {
          supporter: { select: { displayName: true } },
          leaderNode: { include: { supporter: { select: { displayName: true } } } },
        },
      });

      if (!existing) {
        return reply.code(404).send({ success: false, error: "Relationship record not found." });
      }

      const now = new Date();
      const targetStatus = status || existing.status;
      const isConcluding = (targetStatus === "INACTIVE" || targetStatus === "TRANSFERRED") && existing.status === "ACTIVE";

      const updated = await prisma.$transaction(async (tx) => {
        if (isPrimary === true && !existing.isPrimary) {
          await tx.supporterLeaderRelationship.updateMany({
            where: { supporterId: existing.supporterId, status: "ACTIVE", isPrimary: true },
            data: { isPrimary: false },
          });
        }

        return tx.supporterLeaderRelationship.update({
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
        clientIp: getClientIp(request),
        sanitizedDiff: {
          relationshipId: id,
          supporterName: existing.supporter.displayName,
          leaderName: existing.leaderNode.supporter.displayName,
          previousStatus: existing.status,
          newStatus: targetStatus,
          isPrimary: updated.isPrimary,
        },
      });

      return reply.send(
        sanitizeBigInt({
          success: true,
          message: "Relationship updated successfully.",
          relationship: updated,
        })
      );
    } catch (err: unknown) {
      const error = err as Error;
      console.error("[ADMIN-RELATIONSHIP-PATCH-ERROR]", error);
      return reply.code(500).send({ success: false, error: error.message });
    }
  });
}
