import type { FastifyInstance } from "fastify";
import { prisma } from "../../lib/prisma";
import { getCurrentSession } from "../../lib/session";
import { recordAuditLog } from "../../lib/audit";
import { sanitizeBigInt } from "../../lib/bigint";
import {
  generateEventSlug,
  generateRegistrationNumber,
  normalizePhoneE164,
  dispatchSimulatedNotification,
} from "../../lib/events";
import { EventCategory, EventStatus, RegistrationStatus, NotificationChannel, Prisma } from "@prisma/client";

export async function eventRoutes(app: FastifyInstance) {
  // GET /api/events
  app.get("/api/events", async (request, reply) => {
    try {
      const query = (request.query || {}) as Record<string, string | undefined>;
      const category = query.category?.trim();
      const search = query.search?.trim();

      const where: Prisma.EventWhereInput = {
        status: "PUBLISHED",
        isPublic: true,
      };

      if (category && category !== "ALL" && Object.values(EventCategory).includes(category as EventCategory)) {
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

      return reply.send({ success: true, events: sanitizeBigInt(formatted) });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load events";
      return reply.code(500).send({ success: false, error: msg });
    }
  });

  // POST /api/events
  app.post("/api/events", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required" });
      }

      const user = await prisma.userAccount.findUnique({
        where: { id: session.userId, isActive: true },
        include: { userRoles: true },
      });
      const roles = user?.userRoles.map((r) => r.roleId) || [];
      if (!roles.includes("ADMIN") && !roles.includes("LEAD")) {
        return reply.code(403).send({ success: false, error: "Unauthorized. Requires ADMIN or LEAD." });
      }

      const body = (request.body || {}) as Record<string, unknown>;
      const title = body.title as string | undefined;
      const category = body.category as string | undefined;
      const description = body.description as string | undefined;
      const venue = body.venue as string | undefined;
      const address = body.address as string | undefined;
      const startDate = body.startDate as string | undefined;
      const endDate = body.endDate as string | undefined;
      const capacity = body.capacity !== undefined ? body.capacity : 0;
      const registrationDeadline = body.registrationDeadline as string | undefined;
      const status = (body.status as string) || "DRAFT";
      const isPublic = body.isPublic !== undefined ? body.isPublic : true;
      const featuredImage = body.featuredImage as string | undefined;
      const schedule = body.schedule as Prisma.InputJsonValue | undefined;

      if (!title?.trim() || !category || !venue?.trim() || !startDate || !endDate) {
        return reply.code(400).send({
          success: false,
          error: "Title, category, venue, start date and end date are required.",
        });
      }

      if (!Object.values(EventCategory).includes(category as EventCategory)) {
        return reply.code(400).send({ success: false, error: "Invalid event category." });
      }
      if (!Object.values(EventStatus).includes(status as EventStatus)) {
        return reply.code(400).send({ success: false, error: "Invalid event status." });
      }

      const start = new Date(startDate);
      const end = new Date(endDate);
      if (end < start) {
        return reply.code(400).send({
          success: false,
          error: "Event end date cannot be earlier than start date.",
        });
      }

      const deadline = registrationDeadline ? new Date(registrationDeadline) : null;
      if (deadline && deadline > end) {
        return reply.code(400).send({
          success: false,
          error: "Registration deadline cannot be after the event end date.",
        });
      }

      const cap = Math.max(0, parseInt(String(capacity), 10) || 0);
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
          schedule: schedule ?? Prisma.JsonNull,
          createdById: session.userId,
        },
      });

      await recordAuditLog({
        actorUserId: session.userId,
        action: "EVENT_CREATED",
        targetEntity: "Event",
        targetId: event.id,
        sanitizedDiff: { title: event.title, category: event.category, slug: event.slug, capacity: event.capacity },
      });

      return reply.code(201).send({ success: true, event: sanitizeBigInt(event) });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to create event";
      return reply.code(500).send({ success: false, error: msg });
    }
  });

  // GET /api/events/:idOrSlug
  app.get("/api/events/:idOrSlug", async (request, reply) => {
    try {
      const { idOrSlug } = request.params as { idOrSlug: string };
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);

      const event = await prisma.event.findFirst({
        where: isUuid ? { OR: [{ id: idOrSlug }, { slug: idOrSlug }] } : { slug: idOrSlug },
        include: {
          registrations: { select: { id: true, status: true, attendeeCount: true } },
          donations: { where: { settlementStatus: "SETTLED" }, select: { amountPaisa: true } },
          _count: { select: { volunteers: true, sevaActivities: true } },
        },
      });

      if (!event) {
        return reply.code(404).send({ success: false, error: "Event not found" });
      }

      const confirmedAttendees = event.registrations
        .filter((r) => r.status === "CONFIRMED")
        .reduce((acc, r) => acc + r.attendeeCount, 0);
      const waitlistedAttendees = event.registrations
        .filter((r) => r.status === "WAITLISTED")
        .reduce((acc, r) => acc + r.attendeeCount, 0);
      const totalDonationsPaisa = event.donations.reduce((acc, d) => acc + Number(d.amountPaisa), 0);

      const formatted = {
        ...event,
        registrations: undefined,
        donations: undefined,
        confirmedAttendees,
        waitlistedAttendees,
        spotsRemaining: event.capacity > 0 ? Math.max(0, event.capacity - confirmedAttendees) : null,
        isFull: event.capacity > 0 && confirmedAttendees >= event.capacity,
        totalDonationsPaisa,
      };

      return reply.send({ success: true, event: sanitizeBigInt(formatted) });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load event details";
      return reply.code(500).send({ success: false, error: msg });
    }
  });

  // PATCH /api/events/:idOrSlug
  app.patch("/api/events/:idOrSlug", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required" });
      }

      const user = await prisma.userAccount.findUnique({
        where: { id: session.userId, isActive: true },
        include: { userRoles: true },
      });
      const roles = user?.userRoles.map((r) => r.roleId) || [];
      if (!roles.includes("ADMIN") && !roles.includes("LEAD")) {
        return reply.code(403).send({ success: false, error: "Unauthorized. Requires ADMIN or LEAD." });
      }

      const { idOrSlug } = request.params as { idOrSlug: string };
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);

      const existing = await prisma.event.findFirst({
        where: isUuid ? { OR: [{ id: idOrSlug }, { slug: idOrSlug }] } : { slug: idOrSlug },
      });

      if (!existing) {
        return reply.code(404).send({ success: false, error: "Event not found" });
      }

      const body = (request.body || {}) as Record<string, unknown>;
      const updateData: Record<string, unknown> = {};

      if (body.title !== undefined) updateData.title = (body.title as string).trim();
      if (body.category !== undefined && Object.values(EventCategory).includes(body.category as EventCategory)) {
        updateData.category = body.category;
      }
      if (body.description !== undefined) updateData.description = (body.description as string | null)?.trim() || null;
      if (body.venue !== undefined) updateData.venue = (body.venue as string).trim();
      if (body.address !== undefined) updateData.address = (body.address as string | null)?.trim() || null;
      if (body.featuredImage !== undefined) updateData.featuredImage = (body.featuredImage as string | null)?.trim() || null;
      if (body.isPublic !== undefined) updateData.isPublic = Boolean(body.isPublic);
      if (body.schedule !== undefined) updateData.schedule = body.schedule;

      if (body.startDate !== undefined) updateData.startDate = new Date(body.startDate as string);
      if (body.endDate !== undefined) updateData.endDate = new Date(body.endDate as string);
      if (body.registrationDeadline !== undefined) {
        updateData.registrationDeadline = body.registrationDeadline ? new Date(body.registrationDeadline as string) : null;
      }
      if (body.capacity !== undefined) updateData.capacity = Math.max(0, parseInt(String(body.capacity), 10) || 0);
      if (body.status !== undefined && Object.values(EventStatus).includes(body.status as EventStatus)) {
        updateData.status = body.status;
      }

      const finalStart = (updateData.startDate as Date) || existing.startDate;
      const finalEnd = (updateData.endDate as Date) || existing.endDate;
      if (finalEnd < finalStart) {
        return reply.code(400).send({
          success: false,
          error: "Event end date cannot be earlier than start date.",
        });
      }

      const finalDeadline =
        updateData.registrationDeadline !== undefined
          ? (updateData.registrationDeadline as Date | null)
          : existing.registrationDeadline;
      if (finalDeadline && finalDeadline > finalEnd) {
        return reply.code(400).send({
          success: false,
          error: "Registration deadline cannot be after the event end date.",
        });
      }

      const updated = await prisma.event.update({
        where: { id: existing.id },
        data: updateData,
      });

      await recordAuditLog({
        actorUserId: session.userId,
        action: "EVENT_UPDATED",
        targetEntity: "Event",
        targetId: existing.id,
        sanitizedDiff: updateData,
      });

      return reply.send({ success: true, event: sanitizeBigInt(updated) });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update event";
      return reply.code(500).send({ success: false, error: msg });
    }
  });

  // DELETE /api/events/:idOrSlug
  app.delete("/api/events/:idOrSlug", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required" });
      }

      const user = await prisma.userAccount.findUnique({
        where: { id: session.userId, isActive: true },
        include: { userRoles: true },
      });
      const roles = user?.userRoles.map((r) => r.roleId) || [];
      if (!roles.includes("ADMIN")) {
        return reply.code(403).send({ success: false, error: "Unauthorized. Requires ADMIN role." });
      }

      const { idOrSlug } = request.params as { idOrSlug: string };
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);

      const existing = await prisma.event.findFirst({
        where: isUuid ? { OR: [{ id: idOrSlug }, { slug: idOrSlug }] } : { slug: idOrSlug },
      });

      if (!existing) {
        return reply.code(404).send({ success: false, error: "Event not found" });
      }

      await prisma.event.delete({ where: { id: existing.id } });

      await recordAuditLog({
        actorUserId: session.userId,
        action: "EVENT_DELETED",
        targetEntity: "Event",
        targetId: existing.id,
        sanitizedDiff: { title: existing.title, slug: existing.slug },
      });

      return reply.send({ success: true, message: "Event deleted successfully" });
    } catch (err: unknown) {
      const errorStr = String(err);
      if (
        errorStr.includes("23001") ||
        errorStr.includes("P2003") ||
        errorStr.includes("Foreign key constraint") ||
        errorStr.includes("violates RESTRICT") ||
        errorStr.includes("42501") ||
        errorStr.includes("permission denied")
      ) {
        return reply.code(409).send({
          success: false,
          error:
            "This event cannot be physically deleted. Historical records and database policies protect it from physical deletion. Please archive or cancel the event instead.",
        });
      }
      const msg = err instanceof Error ? err.message : "Failed to delete event";
      return reply.code(500).send({ success: false, error: msg });
    }
  });

  // POST /api/events/:idOrSlug/register
  app.post("/api/events/:idOrSlug/register", async (request, reply) => {
    try {
      const { idOrSlug } = request.params as { idOrSlug: string };
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);

      const event = await prisma.event.findFirst({
        where: isUuid ? { OR: [{ id: idOrSlug }, { slug: idOrSlug }] } : { slug: idOrSlug },
        include: {
          registrations: { where: { status: "CONFIRMED" }, select: { attendeeCount: true } },
        },
      });

      if (!event) {
        return reply.code(404).send({ success: false, error: "Event not found." });
      }

      if (event.status !== "PUBLISHED") {
        return reply.code(400).send({ success: false, error: "Registrations are currently closed for this event." });
      }

      if (event.registrationDeadline && new Date() > event.registrationDeadline) {
        return reply.code(400).send({ success: false, error: "The registration deadline for this event has passed." });
      }

      const body = (request.body || {}) as Record<string, unknown>;
      const participantName = body.participantName as string | undefined;
      const contactPhone = body.contactPhone as string | undefined;
      const contactEmail = body.contactEmail as string | undefined;
      const city = body.city as string | undefined;
      const attendeeCount = body.attendeeCount !== undefined ? body.attendeeCount : 1;
      const specialNeedsNotes = body.specialNeedsNotes as string | undefined;

      if (!participantName?.trim()) {
        return reply.code(400).send({ success: false, error: "Participant name is required." });
      }

      if (!contactPhone?.trim()) {
        return reply.code(400).send({ success: false, error: "Contact phone number is required." });
      }

      const normalizedPhone = normalizePhoneE164(contactPhone);
      if (!normalizedPhone || normalizedPhone.length < 10) {
        return reply.code(400).send({ success: false, error: "Please enter a valid phone number." });
      }

      const attendees = Math.max(1, parseInt(String(attendeeCount), 10) || 1);

      const existingRegistration = await prisma.eventRegistration.findUnique({
        where: { uq_event_phone: { eventId: event.id, contactPhone: normalizedPhone } },
      });

      if (existingRegistration) {
        if (existingRegistration.status === "CONFIRMED" || existingRegistration.status === "WAITLISTED") {
          return reply.code(409).send({
            success: false,
            error: `A registration (${existingRegistration.registrationNumber}) already exists for this phone number. Status: ${existingRegistration.status}.`,
            registrationNumber: existingRegistration.registrationNumber,
            status: existingRegistration.status,
          });
        }
      }

      const currentConfirmedAttendees = event.registrations.reduce((acc, r) => acc + r.attendeeCount, 0);
      let assignedStatus: RegistrationStatus = RegistrationStatus.CONFIRMED;
      if (event.capacity > 0 && currentConfirmedAttendees + attendees > event.capacity) {
        assignedStatus = RegistrationStatus.WAITLISTED;
      }

      const matchingSupporter = await prisma.supporter.findFirst({
        where: { contactPhoneE164: normalizedPhone, profileStatus: "ACTIVE" },
        select: { id: true },
      });

      const regNumber = generateRegistrationNumber();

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

      return reply.send({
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
      return reply.code(500).send({ success: false, error: msg });
    }
  });

  // POST /api/events/registrations/:regNumberOrId/cancel
  app.post("/api/events/registrations/:regNumberOrId/cancel", async (request, reply) => {
    try {
      const { regNumberOrId } = request.params as { regNumberOrId: string };
      const body = ((request.body || {}) as Record<string, string | undefined>);
      const { phone, reason } = body;

      const session = getCurrentSession(request);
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
        include: { event: { select: { id: true, title: true, startDate: true } } },
      });

      if (!registration) {
        return reply.code(404).send({ success: false, error: "Registration not found." });
      }

      if (registration.status === "CANCELLED") {
        return reply.code(400).send({ success: false, error: "Registration is already cancelled." });
      }

      if (!isAdmin) {
        if (!phone) {
          return reply.code(401).send({
            success: false,
            error: "Please provide your registered phone number to verify cancellation.",
          });
        }
        const normalizedPhone = normalizePhoneE164(phone);
        if (normalizedPhone !== registration.contactPhone) {
          return reply.code(403).send({
            success: false,
            error: "The provided phone number does not match the registration record.",
          });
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

      return reply.send({
        success: true,
        message: "Registration has been cancelled successfully.",
        registration: sanitizeBigInt(updated),
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to cancel registration";
      return reply.code(500).send({ success: false, error: msg });
    }
  });
}
