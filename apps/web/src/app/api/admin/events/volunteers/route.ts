import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/session";
import { recordAuditLog } from "@/lib/audit";
import { normalizePhoneE164 } from "@/lib/events";
import { sanitizeBigInt } from "@/lib/bigint";
import { VolunteerStatus } from "@prisma/client";

/**
 * GET /api/admin/events/volunteers
 * List volunteers with optional filtering by eventId, leaderId, status, search.
 */
export async function GET(req: NextRequest) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Authentication required" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const eventId = searchParams.get("eventId")?.trim();
    const leaderId = searchParams.get("leaderId")?.trim();
    const status = searchParams.get("status")?.trim();
    const search = searchParams.get("search")?.trim() || "";

    const where: Record<string, unknown> = {};

    if (eventId) where.eventId = eventId;
    if (leaderId) where.assignedLeaderId = leaderId;
    if (status && Object.values(VolunteerStatus).includes(status as VolunteerStatus)) {
      where.status = status as VolunteerStatus;
    }

    if (search) {
      where.OR = [
        { volunteerName: { contains: search, mode: "insensitive" } },
        { contactPhone: { contains: search } },
        { sevaArea: { contains: search, mode: "insensitive" } },
        { roleResponsibility: { contains: search, mode: "insensitive" } },
      ];
    }

    const volunteers = await prisma.eventVolunteer.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        event: {
          select: { id: true, title: true, slug: true, startDate: true, status: true },
        },
        assignedLeader: {
          select: {
            id: true,
            leadershipLevel: true,
            supporter: {
              select: { id: true, displayName: true, contactPhoneE164: true },
            },
          },
        },
        assignedTasks: {
          select: { id: true, title: true, status: true },
        },
      },
    });

    return NextResponse.json({ success: true, volunteers: sanitizeBigInt(volunteers) });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to load volunteers";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

/**
 * POST /api/admin/events/volunteers
 * Register/enroll a volunteer for an event and optionally assign a coordinating leader.
 */
export async function POST(req: NextRequest) {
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

    const body = await req.json();
    const {
      eventId,
      volunteerName,
      contactPhone,
      contactEmail,
      sevaArea,
      roleResponsibility,
      availabilitySchedule,
      assignedLeaderId,
      status = "ENROLLED",
    } = body;

    if (!eventId || !volunteerName?.trim() || !contactPhone?.trim() || !sevaArea?.trim()) {
      return NextResponse.json(
        { success: false, error: "Event, volunteer name, phone number, and seva area are required." },
        { status: 400 }
      );
    }

    const normalizedPhone = normalizePhoneE164(contactPhone);

    // Verify event exists
    const event = await prisma.event.findUnique({ where: { id: eventId } });
    if (!event) {
      return NextResponse.json({ success: false, error: "Selected event not found." }, { status: 404 });
    }

    // Check unique phone per event
    const existing = await prisma.eventVolunteer.findUnique({
      where: {
        uq_event_volunteer_phone: {
          eventId,
          contactPhone: normalizedPhone,
        },
      },
    });

    if (existing) {
      return NextResponse.json(
        { success: false, error: "A volunteer registration already exists for this phone number and event." },
        { status: 409 }
      );
    }

    // Link supporter profile if matching
    const matchingSupporter = await prisma.supporter.findFirst({
      where: { contactPhoneE164: normalizedPhone, profileStatus: "ACTIVE" },
      select: { id: true },
    });

    const volunteer = await prisma.eventVolunteer.create({
      data: {
        eventId,
        supporterId: matchingSupporter?.id || null,
        assignedLeaderId: assignedLeaderId || null,
        volunteerName: volunteerName.trim(),
        contactPhone: normalizedPhone,
        contactEmail: contactEmail?.trim() || null,
        sevaArea: sevaArea.trim(),
        roleResponsibility: roleResponsibility?.trim() || null,
        availabilitySchedule: availabilitySchedule?.trim() || null,
        status: status as VolunteerStatus,
      },
      include: {
        event: { select: { id: true, title: true } },
        assignedLeader: {
          select: {
            id: true,
            supporter: { select: { displayName: true } },
          },
        },
      },
    });

    // Record audit log
    await recordAuditLog({
      actorUserId: session.userId,
      action: "VOLUNTEER_ENROLLED",
      targetEntity: "EventVolunteer",
      targetId: volunteer.id,
      sanitizedDiff: {
        eventId,
        volunteerName: volunteer.volunteerName,
        sevaArea: volunteer.sevaArea,
        assignedLeaderId,
        status: volunteer.status,
      },
    });

    return NextResponse.json({ success: true, volunteer: sanitizeBigInt(volunteer) }, { status: 201 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to register volunteer";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
