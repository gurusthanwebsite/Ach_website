import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/session";
import { sanitizeBigInt } from "@/lib/bigint";
import { Prisma } from "@prisma/client";

export async function GET(req: NextRequest) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      );
    }

    // Role check: ADMIN or LEAD
    const user = await prisma.userAccount.findUnique({
      where: { id: session.userId, isActive: true },
      include: {
        userRoles: {
          include: { role: true },
        },
      },
    });

    const roles = user?.userRoles.map((ur) => ur.roleId) || [];
    const hasAdminAccess = roles.includes("ADMIN") || roles.includes("LEAD");

    if (!hasAdminAccess) {
      return NextResponse.json(
        { success: false, error: "Access denied. Requires ADMIN or LEAD role." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search")?.trim() || "";
    const action = searchParams.get("action")?.trim() || "";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "50", 10)));
    const skip = (page - 1) * limit;

    const where: Prisma.AuditLogWhereInput = {};

    if (search) {
      where.OR = [
        { action: { contains: search, mode: "insensitive" } },
        { targetEntity: { contains: search, mode: "insensitive" } },
        { targetId: { contains: search, mode: "insensitive" } },
        { recordHash: { contains: search, mode: "insensitive" } },
        {
          actor: {
            phoneAssociations: {
              some: {
                phoneE164: { contains: search },
              },
            },
          },
        },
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
              phoneAssociations: {
                where: { isPrimary: true },
                select: { phoneE164: true },
              },
            },
          },
        },
      }),
    ]);

    // Distinct actions for filter dropdown
    const distinctActions = await prisma.auditLog.findMany({
      distinct: ["action"],
      select: { action: true },
    });

    return NextResponse.json(
      sanitizeBigInt({
        success: true,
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
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      })
    );
  } catch (err: unknown) {
    const error = err as Error;
    console.error("[ADMIN-AUDIT-ERROR]", error);
    return NextResponse.json(
      { success: false, error: "Failed to load audit logs: " + error.message },
      { status: 500 }
    );
  }
}
