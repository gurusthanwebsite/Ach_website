import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/session";
import { recordAuditLog } from "@/lib/audit";
import { sanitizeBigInt } from "@/lib/bigint";
import { EventStatus, EventCategory } from "@prisma/client";

/**
 * GET /api/events/[idOrSlug]
 * Returns event details with confirmed attendees and donation totals.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ idOrSlug: string }> }
) {
  try {
    const { idOrSlug } = await params;
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);

    const event = await prisma.event.findFirst({
      where: isUuid ? { OR: [{ id: idOrSlug }, { slug: idOrSlug }] } : { slug: idOrSlug },
      include: {
        registrations: {
          select: {
            id: true,
            status: true,
            attendeeCount: true,
          },
        },
        donations: {
          where: { settlementStatus: "SETTLED" },
          select: {
            amountPaisa: true,
          },
        },
        _count: {
          select: {
            volunteers: true,
            sevaActivities: true,
          },
        },
      },
    });

    if (!event) {
      return NextResponse.json({ success: false, error: "Event not found" }, { status: 404 });
    }

    const confirmedAttendees = event.registrations
      .filter((r) => r.status === "CONFIRMED")
      .reduce((acc, r) => acc + r.attendeeCount, 0);

    const waitlistedCount = event.registrations
      .filter((r) => r.status === "WAITLISTED")
      .reduce((acc, r) => acc + r.attendeeCount, 0);

    const totalDonationsPaisa = event.donations.reduce(
      (acc, d) => acc + BigInt(d.amountPaisa),
      BigInt(0)
    );

    const spotsRemaining = event.capacity > 0 ? Math.max(0, event.capacity - confirmedAttendees) : null;

    const payload = {
      ...event,
      confirmedAttendees,
      waitlistedCount,
      totalDonationsPaisa: totalDonationsPaisa.toString(),
      spotsRemaining,
      isFull: event.capacity > 0 && confirmedAttendees >= event.capacity,
    };

    return NextResponse.json({ success: true, event: sanitizeBigInt(payload) });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to load event";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

/**
 * PATCH /api/events/[idOrSlug]
 * Admin endpoint to update event details or lifecycle status.
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ idOrSlug: string }> }
) {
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
      return NextResponse.json({ success: false, error: "Unauthorized. Requires ADMIN or LEAD." }, { status: 403 });
    }

    const { idOrSlug } = await params;
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);

    const existing = await prisma.event.findFirst({
      where: isUuid ? { OR: [{ id: idOrSlug }, { slug: idOrSlug }] } : { slug: idOrSlug },
    });

    if (!existing) {
      return NextResponse.json({ success: false, error: "Event not found" }, { status: 404 });
    }

    const body = await req.json();
    const updateData: Record<string, unknown> = {};

    if (body.title !== undefined) updateData.title = body.title.trim();
    if (body.category !== undefined && Object.values(EventCategory).includes(body.category)) {
      updateData.category = body.category;
    }
    if (body.description !== undefined) updateData.description = body.description?.trim() || null;
    if (body.venue !== undefined) updateData.venue = body.venue.trim();
    if (body.address !== undefined) updateData.address = body.address?.trim() || null;
    if (body.featuredImage !== undefined) updateData.featuredImage = body.featuredImage?.trim() || null;
    if (body.isPublic !== undefined) updateData.isPublic = Boolean(body.isPublic);
    if (body.schedule !== undefined) updateData.schedule = body.schedule;

    if (body.startDate !== undefined) updateData.startDate = new Date(body.startDate);
    if (body.endDate !== undefined) updateData.endDate = new Date(body.endDate);
    if (body.registrationDeadline !== undefined) {
      updateData.registrationDeadline = body.registrationDeadline ? new Date(body.registrationDeadline) : null;
    }
    if (body.capacity !== undefined) updateData.capacity = Math.max(0, parseInt(body.capacity, 10) || 0);

    if (body.status !== undefined && Object.values(EventStatus).includes(body.status)) {
      updateData.status = body.status;
    }

    // Validate date chronology if dates updated
    const finalStart = (updateData.startDate as Date) || existing.startDate;
    const finalEnd = (updateData.endDate as Date) || existing.endDate;
    if (finalEnd < finalStart) {
      return NextResponse.json(
        { success: false, error: "Event end date cannot be earlier than start date." },
        { status: 400 }
      );
    }

    const updated = await prisma.event.update({
      where: { id: existing.id },
      data: updateData,
    });

    // Record audit log
    await recordAuditLog({
      actorUserId: session.userId,
      action: "EVENT_UPDATED",
      targetEntity: "Event",
      targetId: existing.id,
      sanitizedDiff: updateData,
    });

    return NextResponse.json({ success: true, event: sanitizeBigInt(updated) });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to update event";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

/**
 * DELETE /api/events/[idOrSlug]
 * Admin endpoint attempting deletion (PostgreSQL RESTRICT blocks deletion if relations exist).
 */
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ idOrSlug: string }> }
) {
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
    if (!roles.includes("ADMIN")) {
      return NextResponse.json({ success: false, error: "Unauthorized. Requires ADMIN role." }, { status: 403 });
    }

    const { idOrSlug } = await params;
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);

    const existing = await prisma.event.findFirst({
      where: isUuid ? { OR: [{ id: idOrSlug }, { slug: idOrSlug }] } : { slug: idOrSlug },
    });

    if (!existing) {
      return NextResponse.json({ success: false, error: "Event not found" }, { status: 404 });
    }

    // Attempt delete
    await prisma.event.delete({
      where: { id: existing.id },
    });

    await recordAuditLog({
      actorUserId: session.userId,
      action: "EVENT_DELETED",
      targetEntity: "Event",
      targetId: existing.id,
      sanitizedDiff: { title: existing.title, slug: existing.slug },
    });

    return NextResponse.json({ success: true, message: "Event deleted successfully" });
  } catch (err: unknown) {
    // If PostgreSQL RESTRICT blocked the deletion:
    const errorStr = String(err);
    if (
      errorStr.includes("23001") ||
      errorStr.includes("P2003") ||
      errorStr.includes("Foreign key constraint") ||
      errorStr.includes("violates RESTRICT") ||
      errorStr.includes("42501") ||
      errorStr.includes("permission denied")
    ) {
      return NextResponse.json(
        {
          success: false,
          error:
            "This event cannot be physically deleted. Historical records and database policies protect it from physical deletion. Please archive or cancel the event instead.",
        },
        { status: 409 }
      );
    }
    const msg = err instanceof Error ? err.message : "Failed to delete event";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
