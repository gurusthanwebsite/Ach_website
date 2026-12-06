import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/session";
import { sanitizeBigInt } from "@/lib/bigint";
import { EventCategory, EventStatus } from "@prisma/client";

/**
 * GET /api/admin/events
 * Admin list of all events with detailed metrics, status, attendee headcounts and donation totals.
 */
export async function GET(req: NextRequest) {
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
      return NextResponse.json({ success: false, error: "Unauthorized. Requires ADMIN or LEAD role." }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const category = searchParams.get("category")?.trim();
    const status = searchParams.get("status")?.trim();
    const search = searchParams.get("search")?.trim() || "";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "50", 10)));
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};

    if (category && Object.values(EventCategory).includes(category as EventCategory)) {
      where.category = category as EventCategory;
    }

    if (status && Object.values(EventStatus).includes(status as EventStatus)) {
      where.status = status as EventStatus;
    }

    if (search) {
      where.OR = [
        { title: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
        { venue: { contains: search, mode: "insensitive" } },
        { slug: { contains: search, mode: "insensitive" } },
      ];
    }

    const [total, events] = await Promise.all([
      prisma.event.count({ where }),
      prisma.event.findMany({
        where,
        skip,
        take: limit,
        orderBy: { startDate: "desc" },
        include: {
          createdBy: {
            select: { id: true, email: true },
          },
          registrations: {
            select: { id: true, status: true, attendeeCount: true },
          },
          volunteers: {
            select: { id: true, status: true },
          },
          sevaActivities: {
            select: { id: true, status: true },
          },
          donations: {
            where: { settlementStatus: "SETTLED" },
            select: { amountPaisa: true },
          },
        },
      }),
    ]);

    const items = events.map((evt) => {
      const confirmedCount = evt.registrations
        .filter((r) => r.status === "CONFIRMED")
        .reduce((sum, r) => sum + r.attendeeCount, 0);

      const waitlistCount = evt.registrations
        .filter((r) => r.status === "WAITLISTED")
        .reduce((sum, r) => sum + r.attendeeCount, 0);

      const attendedCount = evt.registrations
        .filter((r) => r.status === "ATTENDED")
        .reduce((sum, r) => sum + r.attendeeCount, 0);

      const totalDonationsPaisa = evt.donations.reduce(
        (sum, d) => sum + BigInt(d.amountPaisa),
        BigInt(0)
      );

      const completedTasks = evt.sevaActivities.filter((t) => t.status === "COMPLETED").length;

      return {
        id: evt.id,
        slug: evt.slug,
        title: evt.title,
        category: evt.category,
        description: evt.description,
        venue: evt.venue,
        address: evt.address,
        startDate: evt.startDate,
        endDate: evt.endDate,
        capacity: evt.capacity,
        registrationDeadline: evt.registrationDeadline,
        status: evt.status,
        isPublic: evt.isPublic,
        featuredImage: evt.featuredImage,
        schedule: evt.schedule,
        createdAt: evt.createdAt,
        createdBy: evt.createdBy,
        stats: {
          totalRegistrations: evt.registrations.length,
          confirmedAttendees: confirmedCount,
          waitlistedAttendees: waitlistCount,
          attendedCount,
          totalVolunteers: evt.volunteers.length,
          checkedInVolunteers: evt.volunteers.filter((v) => v.status === "CHECKED_IN").length,
          totalSevaTasks: evt.sevaActivities.length,
          completedSevaTasks: completedTasks,
          totalDonationsPaisa: totalDonationsPaisa.toString(),
        },
      };
    });

    return NextResponse.json({
      success: true,
      data: sanitizeBigInt(items),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to load admin events";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
