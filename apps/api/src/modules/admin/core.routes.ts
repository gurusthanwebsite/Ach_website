import type { FastifyInstance } from "fastify";
import { prisma } from "../../lib/prisma";
import { getCurrentSession } from "../../lib/session";
import { sanitizeBigInt } from "../../lib/bigint";
import { verifyAuditLogChain } from "../../lib/audit";
import { Prisma } from "@prisma/client";

export async function adminCoreRoutes(app: FastifyInstance) {
  // GET /api/admin/stats
  app.get("/api/admin/stats", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required" });
      }

      const user = await prisma.userAccount.findUnique({
        where: { id: session.userId, isActive: true },
        include: { userRoles: { include: { role: true } } },
      });

      const roles = user?.userRoles.map((ur) => ur.roleId) || [];
      if (!roles.includes("ADMIN")) {
        return reply.code(403).send({ success: false, error: "Access denied. Requires ADMIN role." });
      }

      const [totalSupporters, activeSupporters, verifiedPhoneSupporters, identityVerifiedSupporters] = await Promise.all([
        prisma.supporter.count({ where: { deletedAt: null } }),
        prisma.supporter.count({ where: { profileStatus: "ACTIVE", deletedAt: null } }),
        prisma.supporter.count({ where: { isPhoneVerified: true, deletedAt: null } }),
        prisma.supporter.count({ where: { isIdentityVerified: true, deletedAt: null } }),
      ]);

      const [totalUserAccounts, totalConsentsGranted, totalAuditLogs, totalActiveInterests] = await Promise.all([
        prisma.userAccount.count({ where: { deletedAt: null } }),
        prisma.supporterConsent.count({ where: { isGranted: true } }),
        prisma.auditLog.count(),
        prisma.supporterInterest.count({ where: { status: "ACTIVE" } }),
      ]);

      const [allCategories, interestCounts] = await Promise.all([
        prisma.interestCategory.findMany({
          where: { isActive: true },
          orderBy: { sortOrder: "asc" },
          select: { id: true, displayName: true, description: true, sortOrder: true },
        }),
        prisma.supporterInterest.groupBy({
          by: ["interestId"],
          where: { status: "ACTIVE" },
          _count: { supporterId: true },
        }),
      ]);

      const countMap = new Map(interestCounts.map((ic) => [ic.interestId, ic._count.supporterId]));
      const interestStats = allCategories.map((cat) => ({
        id: cat.id,
        name: cat.displayName,
        description: cat.description,
        sortOrder: cat.sortOrder,
        count: countMap.get(cat.id) || 0,
        percentage: totalSupporters > 0 ? Math.round(((countMap.get(cat.id) || 0) / totalSupporters) * 100) : 0,
      }));

      const recentSupporters = await prisma.supporter.findMany({
        where: { deletedAt: null },
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          id: true,
          displayName: true,
          contactPhoneE164: true,
          city: true,
          stateProvince: true,
          createdAt: true,
          interests: {
            where: { status: "ACTIVE" },
            select: { category: { select: { displayName: true } } },
          },
        },
      });

      const languageGroups = await prisma.supporter.groupBy({
        by: ["preferredLanguage"],
        where: { deletedAt: null },
        _count: { id: true },
      });

      const languageMap: Record<string, string> = {
        en: "English",
        te: "Telugu",
        ta: "Tamil",
        hi: "Hindi",
        kn: "Kannada",
      };

      const languageStats = languageGroups.map((lg) => ({
        code: lg.preferredLanguage,
        name: languageMap[lg.preferredLanguage] || lg.preferredLanguage.toUpperCase(),
        count: lg._count.id,
      }));

      return reply.send(
        sanitizeBigInt({
          success: true,
          metrics: {
            totalSupporters,
            activeSupporters,
            verifiedPhoneSupporters,
            identityVerifiedSupporters,
            totalUserAccounts,
            totalConsentsGranted,
            totalAuditLogs,
            totalActiveInterests,
            interestStats,
            languageStats,
            recentSupporters: recentSupporters.map((s) => ({
              ...s,
              interests: s.interests.map((i) => i.category.displayName),
            })),
          },
        })
      );
    } catch (err: unknown) {
      const error = err as Error;
      console.error("[ADMIN-STATS-ERROR]", error);
      return reply.code(500).send({
        success: false,
        error: "Failed to load admin metrics: " + error.message,
      });
    }
  });

  // GET /api/admin/supporters
  app.get("/api/admin/supporters", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required" });
      }

      const user = await prisma.userAccount.findUnique({
        where: { id: session.userId, isActive: true },
        include: { userRoles: { include: { role: true } } },
      });

      const roles = user?.userRoles.map((ur) => ur.roleId) || [];
      if (!roles.includes("ADMIN")) {
        return reply.code(403).send({ success: false, error: "Access denied. Requires ADMIN role." });
      }

      const query = (request.query || {}) as Record<string, string | undefined>;
      const search = query.search?.trim() || "";
      const interestFilter = query.interest?.trim() || "";
      const page = Math.max(1, parseInt(query.page || "1", 10));
      const limit = Math.min(100, Math.max(1, parseInt(query.limit || "50", 10)));
      const skip = (page - 1) * limit;

      const where: Record<string, unknown> = { deletedAt: null };

      if (search) {
        where.OR = [
          { displayName: { contains: search, mode: "insensitive" } },
          { firstName: { contains: search, mode: "insensitive" } },
          { lastName: { contains: search, mode: "insensitive" } },
          { contactPhoneE164: { contains: search } },
          { city: { contains: search, mode: "insensitive" } },
          { stateProvince: { contains: search, mode: "insensitive" } },
          { contactEmail: { contains: search, mode: "insensitive" } },
        ];
      }

      if (interestFilter) {
        where.interests = { some: { interestId: interestFilter, status: "ACTIVE" } };
      }

      const [total, supporters] = await Promise.all([
        prisma.supporter.count({ where }),
        prisma.supporter.findMany({
          where,
          orderBy: { createdAt: "desc" },
          skip,
          take: limit,
          include: {
            interests: { orderBy: { recordedAt: "desc" }, include: { category: true } },
            consents: { orderBy: { recordedAt: "desc" } },
            accountAccesses: {
              where: { isActive: true },
              include: {
                user: {
                  select: {
                    id: true,
                    email: true,
                    isActive: true,
                    lastLoginAt: true,
                    phoneAssociations: {
                      where: { isActive: true },
                      select: { phoneE164: true, isPrimary: true },
                    },
                  },
                },
              },
            },
            familyAsPrimary: {
              where: { status: "ACTIVE" },
              include: { memberSupporter: { select: { id: true, displayName: true, contactPhoneE164: true } } },
            },
            familyAsMember: {
              where: { status: "ACTIVE" },
              include: { primarySupporter: { select: { id: true, displayName: true, contactPhoneE164: true } } },
            },
          },
        }),
      ]);

      return reply.send(
        sanitizeBigInt({
          success: true,
          supporters,
          pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
        })
      );
    } catch (err: unknown) {
      const error = err as Error;
      console.error("[ADMIN-SUPPORTERS-ERROR]", error);
      return reply.code(500).send({
        success: false,
        error: "Failed to load supporters: " + error.message,
      });
    }
  });

  // GET /api/admin/audit
  app.get("/api/admin/audit", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required" });
      }

      const user = await prisma.userAccount.findUnique({
        where: { id: session.userId, isActive: true },
        include: { userRoles: { include: { role: true } } },
      });

      const roles = user?.userRoles.map((ur) => ur.roleId) || [];
      if (!roles.includes("ADMIN")) {
        return reply.code(403).send({ success: false, error: "Access denied. Requires ADMIN role." });
      }

      const query = (request.query || {}) as Record<string, string | undefined>;
      const search = query.search?.trim() || "";
      const action = query.action?.trim() || "";
      const page = Math.max(1, parseInt(query.page || "1", 10));
      const limit = Math.min(100, Math.max(1, parseInt(query.limit || "50", 10)));
      const skip = (page - 1) * limit;

      const where: Prisma.AuditLogWhereInput = {};

      if (search) {
        where.OR = [
          { action: { contains: search, mode: "insensitive" } },
          { targetEntity: { contains: search, mode: "insensitive" } },
          { targetId: { contains: search, mode: "insensitive" } },
          { recordHash: { contains: search, mode: "insensitive" } },
          { actor: { phoneAssociations: { some: { phoneE164: { contains: search } } } } },
        ];
      }

      if (action) {
        where.action = action;
      }

      const [total, logs] = await Promise.all([
        prisma.auditLog.count({ where }),
        prisma.auditLog.findMany({
          where,
          orderBy: { id: "desc" },
          skip,
          take: limit,
          include: {
            actor: {
              select: {
                id: true,
                email: true,
                phoneAssociations: { where: { isPrimary: true }, select: { phoneE164: true } },
              },
            },
          },
        }),
      ]);

      const verifyLimitParam = query.verifyLimit ? parseInt(query.verifyLimit, 10) : undefined;
      const [distinctActions, chainVerification] = await Promise.all([
        prisma.auditLog.findMany({
          distinct: ["action"],
          select: { action: true },
        }),
        verifyAuditLogChain(
          verifyLimitParam && !isNaN(verifyLimitParam) && verifyLimitParam > 0
            ? { limit: verifyLimitParam }
            : undefined
        ),
      ]);

      return reply.send(
        sanitizeBigInt({
          success: true,
          chainVerification,
          logs: logs.map((log) => ({
            id: log.id.toString(),
            action: log.action,
            targetEntity: log.targetEntity,
            targetId: log.targetId,
            clientIp: log.clientIp,
            recordHash: log.recordHash,
            prevRecordHash: log.prevRecordHash,
            sanitizedDiff: log.sanitizedDiff,
            createdAt: log.createdAt.toISOString(),
            actorUserId: log.actorUserId,
            actorPhone: log.actor?.phoneAssociations[0]?.phoneE164 || "System/Anonymous",
          })),
          availableActions: distinctActions.map((a) => a.action),
          pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
        })
      );
    } catch (err: unknown) {
      const error = err as Error;
      console.error("[ADMIN-AUDIT-ERROR]", error);
      return reply.code(500).send({
        success: false,
        error: "Failed to load audit logs: " + error.message,
      });
    }
  });
}
