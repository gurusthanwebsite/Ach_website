import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/session";
import { recordAuditLog } from "@/lib/audit";
import { normalizePhoneE164, dispatchSimulatedNotification } from "@/lib/events";
import { sanitizeBigInt } from "@/lib/bigint";
import { RegistrationStatus, NotificationChannel } from "@prisma/client";

/**
 * POST /api/events/registrations/[regNumberOrId]/cancel
 * Cancels an event registration. Can be called by participant (with phone verification) or Admin.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ regNumberOrId: string }> }
) {
  try {
    const { regNumberOrId } = await params;
    const body = await req.json().catch(() => ({}));
    const { phone, reason } = body;

    const session = await getCurrentSession();
    let isAdmin = false;

    if (session) {
      const user = await prisma.userAccount.findUnique({
        where: { id: session.userId, isActive: true },
        include: { userRoles: true },
      });
      const roles = user?.userRoles.map((r) => r.roleId) || [];
      isAdmin = roles.includes("ADMIN") || roles.includes("LEAD");
    }

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(regNumberOrId);
    const registration = await prisma.eventRegistration.findFirst({
      where: isUuid
        ? { OR: [{ registrationNumber: regNumberOrId }, { id: regNumberOrId }] }
        : { registrationNumber: regNumberOrId },
      include: {
        event: {
          select: { id: true, title: true, startDate: true },
        },
      },
    });

    if (!registration) {
      return NextResponse.json({ success: false, error: "Registration not found." }, { status: 404 });
    }

    if (registration.status === "CANCELLED") {
      return NextResponse.json({ success: false, error: "Registration is already cancelled." }, { status: 400 });
    }

    // Authorization: if not admin, must supply matching phone number
    if (!isAdmin) {
      if (!phone) {
        return NextResponse.json(
          { success: false, error: "Please provide your registered phone number to verify cancellation." },
          { status: 401 }
        );
      }
      const normalizedPhone = normalizePhoneE164(phone);
      if (normalizedPhone !== registration.contactPhone) {
        return NextResponse.json(
          { success: false, error: "The provided phone number does not match the registration record." },
          { status: 403 }
        );
      }
    }

    const updated = await prisma.eventRegistration.update({
      where: { id: registration.id },
      data: {
        status: RegistrationStatus.CANCELLED,
        cancelledAt: new Date(),
        cancellationReason: reason?.trim() || (isAdmin ? "Cancelled by Administrator" : "Cancelled by Participant"),
      },
    });

    // Dispatch Simulated Cancellation Notification
    await dispatchSimulatedNotification({
      eventId: registration.eventId,
      registrationId: registration.id,
      channel: NotificationChannel.SMS,
      recipient: registration.contactPhone,
      templateId: "EVENT_REG_CANCELLED_SMS",
      payload: {
        registrationNumber: registration.registrationNumber,
        eventTitle: registration.event.title,
      },
    });

    // Record audit log
    await recordAuditLog({
      actorUserId: session?.userId || null,
      action: "EVENT_REGISTRATION_CANCELLED",
      targetEntity: "EventRegistration",
      targetId: registration.id,
      sanitizedDiff: {
        registrationNumber: registration.registrationNumber,
        previousStatus: registration.status,
        newStatus: "CANCELLED",
        cancelledBy: isAdmin ? "ADMIN" : "PARTICIPANT",
        reason: updated.cancellationReason,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Registration has been cancelled successfully.",
      registration: sanitizeBigInt(updated),
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to cancel registration";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
