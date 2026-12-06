import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/session";
import { sanitizeBigInt } from "@/lib/bigint";

/**
 * GET /api/admin/events/stats
 * Event Overview & Analytics dashboard KPIs.
 * Queries existing models: Event, EventRegistration, EventVolunteer, SevaActivity, Donation.
 */
export async function GET() {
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

    const now = new Date();

    const [
      totalEvents,
      upcomingEvents,
      completedEvents,
      draftEvents,
      cancelledEvents,
      allRegistrations,
      allVolunteers,
      allTasks,
      eventDonations,
    ] = await Promise.all([
      prisma.event.count(),
      prisma.event.count({ where: { status: "PUBLISHED", startDate: { gte: now } } }),
      prisma.event.count({ where: { status: "COMPLETED" } }),
      prisma.event.count({ where: { status: "DRAFT" } }),
      prisma.event.count({ where: { status: "CANCELLED" } }),

      prisma.eventRegistration.findMany({
        select: { status: true, attendeeCount: true },
      }),

      prisma.eventVolunteer.findMany({
        select: { status: true },
      }),

      prisma.sevaActivity.findMany({
        select: { status: true, priority: true },
      }),

      // Event-wise donations strictly from existing Donation table
      prisma.donation.findMany({
        where: { eventId: { not: null }, settlementStatus: "SETTLED" },
        select: {
          eventId: true,
          amountPaisa: true,
          event: {
            select: { id: true, title: true, slug: true, category: true },
          },
        },
      }),
    ]);

    // Registration aggregates
    const totalRegistrations = allRegistrations.length;
    const confirmedAttendees = allRegistrations
      .filter((r) => r.status === "CONFIRMED")
      .reduce((sum, r) => sum + r.attendeeCount, 0);
    const waitlistedAttendees = allRegistrations
      .filter((r) => r.status === "WAITLISTED")
      .reduce((sum, r) => sum + r.attendeeCount, 0);
    const attendedCount = allRegistrations
      .filter((r) => r.status === "ATTENDED")
      .reduce((sum, r) => sum + r.attendeeCount, 0);

    // Volunteer aggregates
    const totalVolunteers = allVolunteers.length;
    const checkedInVolunteers = allVolunteers.filter((v) => v.status === "CHECKED_IN").length;
    const completedVolunteers = allVolunteers.filter((v) => v.status === "COMPLETED").length;

    // Seva activity aggregates
    const totalTasks = allTasks.length;
    const completedTasks = allTasks.filter((t) => t.status === "COMPLETED").length;
    const pendingTasks = allTasks.filter((t) => t.status === "PENDING" || t.status === "IN_PROGRESS").length;
    const urgentTasks = allTasks.filter((t) => t.priority === "URGENT" && t.status !== "COMPLETED").length;
    const taskCompletionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    // Financial donation aggregates per event
    const eventDonationMap: Record<
      string,
      { eventId: string; title: string; slug: string; category: string; totalPaisa: bigint; donationCount: number }
    > = {};

    let totalEventDonationPaisa = BigInt(0);

    for (const d of eventDonations) {
      if (!d.eventId || !d.event) continue;
      const paisa = BigInt(d.amountPaisa);
      totalEventDonationPaisa += paisa;

      if (!eventDonationMap[d.eventId]) {
        eventDonationMap[d.eventId] = {
          eventId: d.eventId,
          title: d.event.title,
          slug: d.event.slug,
          category: d.event.category,
          totalPaisa: BigInt(0),
          donationCount: 0,
        };
      }
      eventDonationMap[d.eventId].totalPaisa += paisa;
      eventDonationMap[d.eventId].donationCount += 1;
    }

    const eventDonationBreakdown = Object.values(eventDonationMap).map((e) => ({
      ...e,
      totalPaisa: e.totalPaisa.toString(),
    }));

    const response = {
      events: {
        total: totalEvents,
        upcoming: upcomingEvents,
        completed: completedEvents,
        draft: draftEvents,
        cancelled: cancelledEvents,
      },
      registrations: {
        total: totalRegistrations,
        confirmedAttendees,
        waitlistedAttendees,
        attendedCount,
      },
      volunteers: {
        total: totalVolunteers,
        checkedIn: checkedInVolunteers,
        completed: completedVolunteers,
      },
      sevaTasks: {
        total: totalTasks,
        completed: completedTasks,
        pending: pendingTasks,
        urgent: urgentTasks,
        completionRate: taskCompletionRate,
      },
      financials: {
        totalAttributedDonationsPaisa: totalEventDonationPaisa.toString(),
        totalAttributedDonationsCount: eventDonations.length,
        eventDonationBreakdown,
      },
    };

    return NextResponse.json({ success: true, stats: sanitizeBigInt(response) });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to load event stats";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
