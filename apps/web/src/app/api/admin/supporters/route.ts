import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/session";
import { sanitizeBigInt } from "@/lib/bigint";

export async function GET(req: NextRequest) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      );
    }

    // Role check: ADMIN or LEAD required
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
    const interestFilter = searchParams.get("interest")?.trim() || "";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "50", 10)));
    const skip = (page - 1) * limit;

    // Build filter conditions
    const where: Record<string, unknown> = {
      deletedAt: null,
    };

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
      where.interests = {
        some: {
          interestId: interestFilter,
          status: "ACTIVE",
        },
      };
    }

    const [total, supporters] = await Promise.all([
      prisma.supporter.count({ where }),
      prisma.supporter.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        include: {
          // Complete Interests
          interests: {
            orderBy: { recordedAt: "desc" },
            include: {
              category: true,
            },
          },
          // Complete Consents
          consents: {
            orderBy: { recordedAt: "desc" },
          },
          // Account Access & Connected Users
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
          // Family Relationships
          familyAsPrimary: {
            where: { status: "ACTIVE" },
            include: {
              memberSupporter: {
                select: { id: true, displayName: true, contactPhoneE164: true },
              },
            },
          },
          familyAsMember: {
            where: { status: "ACTIVE" },
            include: {
              primarySupporter: {
                select: { id: true, displayName: true, contactPhoneE164: true },
              },
            },
          },
        },
      }),
    ]);

    return NextResponse.json(
      sanitizeBigInt({
        success: true,
        supporters,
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
    console.error("[ADMIN-SUPPORTERS-ERROR]", error);
    return NextResponse.json(
      { success: false, error: "Failed to load supporters: " + error.message },
      { status: 500 }
    );
  }
}
