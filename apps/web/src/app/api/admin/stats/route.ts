import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/session";
import { sanitizeBigInt } from "@/lib/bigint";

export async function GET() {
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

    // 1. Core Supporter counts
    const [totalSupporters, activeSupporters, verifiedPhoneSupporters, identityVerifiedSupporters] = await Promise.all([
      prisma.supporter.count({ where: { deletedAt: null } }),
      prisma.supporter.count({ where: { profileStatus: "ACTIVE", deletedAt: null } }),
      prisma.supporter.count({ where: { isPhoneVerified: true, deletedAt: null } }),
      prisma.supporter.count({ where: { isIdentityVerified: true, deletedAt: null } }),
    ]);

    // 2. User Accounts and System Records
    const [totalUserAccounts, totalConsentsGranted, totalAuditLogs, totalActiveInterests] = await Promise.all([
      prisma.userAccount.count({ where: { deletedAt: null } }),
      prisma.supporterConsent.count({ where: { isGranted: true } }),
      prisma.auditLog.count(),
      prisma.supporterInterest.count({ where: { status: "ACTIVE" } }),
    ]);

    // 3. Complete Seva Categories Breakdown (ensure all active categories appear, even with 0 volunteers)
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

    // 4. Recent 5 registrations with full detail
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
          select: {
            category: {
              select: { displayName: true },
            },
          },
        },
      },
    });

    // 5. Geographic & Language distribution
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

    return NextResponse.json(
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
    return NextResponse.json(
      { success: false, error: "Failed to load admin stats: " + error.message },
      { status: 500 }
    );
  }
}
