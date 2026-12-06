import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { normalizePhoneE164, generateRegistrationNumber, dispatchSimulatedNotification } from "@/lib/events";
import { sanitizeBigInt } from "@/lib/bigint";
import { RegistrationStatus, NotificationChannel } from "@prisma/client";

/**
 * POST /api/events/[idOrSlug]/register
 * Public registration endpoint for devotees and guests.
 */
export async function POST(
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
          where: { status: "CONFIRMED" },
          select: { attendeeCount: true },
        },
      },
    });

    if (!event) {
      return NextResponse.json({ success: false, error: "Event not found." }, { status: 404 });
    }

    if (event.status !== "PUBLISHED") {
      return NextResponse.json(
        { success: false, error: "Registrations are currently closed for this event." },
        { status: 400 }
      );
    }

    // Check registration deadline
    if (event.registrationDeadline && new Date() > event.registrationDeadline) {
      return NextResponse.json(
        { success: false, error: "The registration deadline for this event has passed." },
        { status: 400 }
      );
    }

    const body = await req.json();
    const {
      participantName,
      contactPhone,
      contactEmail,
      city,
      attendeeCount = 1,
      specialNeedsNotes,
    } = body;

    if (!participantName?.trim()) {
      return NextResponse.json({ success: false, error: "Participant name is required." }, { status: 400 });
    }

    if (!contactPhone?.trim()) {
      return NextResponse.json({ success: false, error: "Contact phone number is required." }, { status: 400 });
    }

    const normalizedPhone = normalizePhoneE164(contactPhone);
    if (!normalizedPhone || normalizedPhone.length < 10) {
      return NextResponse.json({ success: false, error: "Please enter a valid phone number." }, { status: 400 });
    }

    const attendees = Math.max(1, parseInt(attendeeCount, 10) || 1);

    // Check for existing active registration by this phone for this event
    const existingRegistration = await prisma.eventRegistration.findUnique({
      where: {
        uq_event_phone: {
          eventId: event.id,
          contactPhone: normalizedPhone,
        },
      },
    });

    if (existingRegistration) {
      if (existingRegistration.status === "CONFIRMED" || existingRegistration.status === "WAITLISTED") {
        return NextResponse.json(
          {
            success: false,
            error: `A registration (${existingRegistration.registrationNumber}) already exists for this phone number. Status: ${existingRegistration.status}.`,
            registrationNumber: existingRegistration.registrationNumber,
            status: existingRegistration.status,
          },
          { status: 409 }
        );
      }
    }

    // Check capacity
    const currentConfirmedAttendees = event.registrations.reduce((acc, r) => acc + r.attendeeCount, 0);
    let assignedStatus: RegistrationStatus = RegistrationStatus.CONFIRMED;

    if (event.capacity > 0 && currentConfirmedAttendees + attendees > event.capacity) {
      assignedStatus = RegistrationStatus.WAITLISTED;
    }

    // Link existing supporter profile if phone matches
    const matchingSupporter = await prisma.supporter.findFirst({
      where: { contactPhoneE164: normalizedPhone, profileStatus: "ACTIVE" },
      select: { id: true },
    });

    const regNumber = generateRegistrationNumber();

    // Create or reactivate registration
    let registration;
    if (existingRegistration) {
      registration = await prisma.eventRegistration.update({
        where: { id: existingRegistration.id },
        data: {
          registrationNumber: regNumber,
          participantName: participantName.trim(),
          contactEmail: contactEmail?.trim() || null,
          city: city?.trim() || null,
          attendeeCount: attendees,
          specialNeedsNotes: specialNeedsNotes?.trim() || null,
          status: assignedStatus,
          registeredAt: new Date(),
          cancelledAt: null,
          cancellationReason: null,
          supporterId: matchingSupporter?.id || null,
        },
      });
    } else {
      registration = await prisma.eventRegistration.create({
        data: {
          eventId: event.id,
          supporterId: matchingSupporter?.id || null,
          registrationNumber: regNumber,
          participantName: participantName.trim(),
          contactPhone: normalizedPhone,
          contactEmail: contactEmail?.trim() || null,
          city: city?.trim() || null,
          attendeeCount: attendees,
          specialNeedsNotes: specialNeedsNotes?.trim() || null,
          status: assignedStatus,
        },
      });
    }

    // Dispatch Simulated Notifications (SMS & WhatsApp)
    await dispatchSimulatedNotification({
      eventId: event.id,
      registrationId: registration.id,
      channel: NotificationChannel.SMS,
      recipient: normalizedPhone,
      templateId: assignedStatus === "CONFIRMED" ? "EVENT_REG_CONFIRMED_SMS" : "EVENT_REG_WAITLIST_SMS",
      payload: {
        registrationNumber: registration.registrationNumber,
        eventTitle: event.title,
        attendeeCount: attendees,
        venue: event.venue,
        startDate: event.startDate.toISOString(),
      },
    });

    if (contactEmail?.trim()) {
      await dispatchSimulatedNotification({
        eventId: event.id,
        registrationId: registration.id,
        channel: NotificationChannel.EMAIL,
        recipient: contactEmail.trim(),
        templateId: "EVENT_REG_CONFIRMED_EMAIL",
        payload: {
          registrationNumber: registration.registrationNumber,
          eventTitle: event.title,
          attendeeCount: attendees,
        },
      });
    }

    // Record audit log
    await recordAuditLog({
      action: "EVENT_REGISTERED",
      targetEntity: "EventRegistration",
      targetId: registration.id,
      sanitizedDiff: {
        eventId: event.id,
        registrationNumber: registration.registrationNumber,
        status: registration.status,
        attendeeCount: attendees,
        participantName: registration.participantName,
      },
    });

    return NextResponse.json({
      success: true,
      registration: sanitizeBigInt(registration),
      event: {
        id: event.id,
        title: event.title,
        venue: event.venue,
        startDate: event.startDate,
        endDate: event.endDate,
      },
      message:
        assignedStatus === "CONFIRMED"
          ? "Your registration is confirmed. We look forward to welcoming you."
          : "The event is currently at full capacity. You have been placed on the waitlist.",
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to register for event";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
