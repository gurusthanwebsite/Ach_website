import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/session";
import { recordAuditLog } from "@/lib/audit";
import { generateEventSlug } from "@/lib/events";
import { sanitizeBigInt } from "@/lib/bigint";
import { EventCategory, EventStatus } from "@prisma/client";

/**
 * GET /api/events
 * Public endpoint to list published upcoming and active events.
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const category = searchParams.get("category")?.trim();
    const search = searchParams.get("search")?.trim() || "";

    const where: Record<string, unknown> = {
      isPublic: true,
      status: EventStatus.PUBLISHED,
    };

    if (category && Object.values(EventCategory).includes(category as EventCategory)) {
      where.category = category as EventCategory;
    }

    if (search) {
      where.OR = [
        { title: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
        { venue: { contains: search, mode: "insensitive" } },
      ];
    }

    const events = await prisma.event.findMany({
      where,
      orderBy: { startDate: "asc" },
      select: {
        id: true,
        slug: true,
        title: true,
        category: true,
        description: true,
        venue: true,
        address: true,
        startDate: true,
        endDate: true,
        capacity: true,
        registrationDeadline: true,
        status: true,
        featuredImage: true,
        registrations: {
          where: { status: "CONFIRMED" },
          select: { attendeeCount: true },
        },
      },
    });

    const formatted = events.map((evt) => {
      const confirmedAttendees = evt.registrations.reduce((acc, r) => acc + r.attendeeCount, 0);
      const spotsRemaining = evt.capacity > 0 ? Math.max(0, evt.capacity - confirmedAttendees) : null;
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
        featuredImage: evt.featuredImage,
        confirmedAttendees,
        spotsRemaining,
        isFull: evt.capacity > 0 && confirmedAttendees >= evt.capacity,
      };
    });

    return NextResponse.json({ success: true, events: sanitizeBigInt(formatted) });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to load events";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

/**
 * POST /api/events
 * Admin endpoint to create a new event.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Authentication required" }, { status: 401 });
    }

    // Role check: ADMIN or LEAD
    const user = await prisma.userAccount.findUnique({
      where: { id: session.userId, isActive: true },
      include: { userRoles: true },
    });
    const roles = user?.userRoles.map((r) => r.roleId) || [];
    if (!roles.includes("ADMIN") && !roles.includes("LEAD")) {
      return NextResponse.json({ success: false, error: "Unauthorized. Requires ADMIN or LEAD." }, { status: 403 });
    }

    const body = await req.json();
    const {
      title,
      category,
      description,
      venue,
      address,
      startDate,
      endDate,
      capacity = 0,
      registrationDeadline,
      status = "DRAFT",
      isPublic = true,
      featuredImage,
      schedule,
    } = body;

    if (!title?.trim() || !category || !venue?.trim() || !startDate || !endDate) {
      return NextResponse.json(
        { success: false, error: "Title, category, venue, start date and end date are required." },
        { status: 400 }
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    if (end < start) {
      return NextResponse.json(
        { success: false, error: "Event end date cannot be earlier than start date." },
        { status: 400 }
      );
    }

    const deadline = registrationDeadline ? new Date(registrationDeadline) : null;
    if (deadline && deadline > end) {
      return NextResponse.json(
        { success: false, error: "Registration deadline cannot be after the event end date." },
        { status: 400 }
      );
    }

    const cap = Math.max(0, parseInt(capacity, 10) || 0);
    const slug = generateEventSlug(title);

    const event = await prisma.event.create({
      data: {
        slug,
        title: title.trim(),
        category: category as EventCategory,
        description: description?.trim() || null,
        venue: venue.trim(),
        address: address?.trim() || null,
        startDate: start,
        endDate: end,
        capacity: cap,
        registrationDeadline: deadline,
        status: status as EventStatus,
        isPublic: Boolean(isPublic),
        featuredImage: featuredImage?.trim() || null,
        schedule: schedule || null,
        createdById: session.userId,
      },
    });

    // Record audit log
    await recordAuditLog({
      actorUserId: session.userId,
      action: "EVENT_CREATED",
      targetEntity: "Event",
      targetId: event.id,
      sanitizedDiff: { title: event.title, category: event.category, slug: event.slug, capacity: event.capacity },
    });

    return NextResponse.json({ success: true, event: sanitizeBigInt(event) }, { status: 201 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to create event";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
