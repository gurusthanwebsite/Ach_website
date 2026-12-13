import type { FastifyInstance, FastifyRequest } from "fastify";
import { prisma } from "../../lib/prisma";
import { getCurrentSession } from "../../lib/session";
import { recordAuditLog } from "../../lib/audit";
import { normalizePhoneE164 } from "../../lib/events";
import { sanitizeBigInt } from "../../lib/bigint";
import { getSubtreeLeaderIds } from "../../lib/hierarchy";
import { EventCategory, EventStatus, RegistrationStatus, VolunteerStatus, TaskStatus, TaskPriority, Prisma } from "@prisma/client";

async function resolveEventAuthContext(request: FastifyRequest) {
  const session = getCurrentSession(request);
  if (!session) {
    return { status: 401 as const, error: "Authentication required" };
  }

  const user = await prisma.userAccount.findUnique({
    where: { id: session.userId, isActive: true },
    include: {
      userRoles: true,
      supporterAccesses: { where: { isActive: true } },
    },
  });
  if (!user) {
    return { status: 401 as const, error: "User account not found." };
  }

  const roles = user.userRoles.map((r) => r.roleId);
  if (roles.includes("ADMIN")) {
    return { status: 200 as const, session, user, isAdmin: true as const, subtreeLeaderIds: null as string[] | null };
  }

  if (!roles.includes("LEAD")) {
    return { status: 403 as const, error: "Unauthorized. Requires ADMIN or active LEAD role." };
  }

  const supporterIds = user.supporterAccesses.map((a) => a.supporterId);
  const leaderNode = supporterIds.length
    ? await prisma.leaderNetworkNode.findFirst({
        where: { supporterId: { in: supporterIds }, status: "ACTIVE" },
      })
    : null;

  if (!leaderNode) {
    return { status: 403 as const, error: "Unauthorized. Active appointed Leader profile required." };
  }

  const subtreeLeaderIds = await getSubtreeLeaderIds(leaderNode.id);
  return { status: 200 as const, session, user, isAdmin: false as const, leaderNode, subtreeLeaderIds };
}

async function leaderHasEventAccess(eventId: string, subtreeLeaderIds: string[]): Promise<boolean> {
  const [volMatch, taskMatch] = await Promise.all([
    prisma.eventVolunteer.findFirst({
      where: { eventId, assignedLeaderId: { in: subtreeLeaderIds } },
      select: { id: true },
    }),
    prisma.sevaActivity.findFirst({
      where: { eventId, assignedLeaderId: { in: subtreeLeaderIds } },
      select: { id: true },
    }),
  ]);
  return Boolean(volMatch || taskMatch);
}

export async function adminEventRoutes(app: FastifyInstance) {
  // GET /api/admin/events
  app.get("/api/admin/events", async (request, reply) => {
    try {
      const auth = await resolveEventAuthContext(request);
      if (auth.status !== 200) {
        return reply.code(auth.status).send({ success: false, error: auth.error });
      }

      const query = (request.query || {}) as Record<string, string | undefined>;
      const eventId = query.eventId?.trim();
      const category = query.category?.trim();
      const status = query.status?.trim();
      const search = query.search?.trim() || "";
      const page = Math.max(1, parseInt(query.page || "1", 10));
      const limit = Math.min(100, Math.max(1, parseInt(query.limit || "50", 10)));
      const skip = (page - 1) * limit;

      if (!auth.isAdmin && eventId) {
        const allowed = await leaderHasEventAccess(eventId, auth.subtreeLeaderIds!);
        if (!allowed) {
          return reply.code(403).send({ success: false, error: "Access denied: event is outside your assigned leadership scope." });
        }
      }

      const where: Record<string, unknown> = {};
      if (eventId) where.id = eventId;
      if (!auth.isAdmin) {
        where.AND = [
          {
            OR: [
              { volunteers: { some: { assignedLeaderId: { in: auth.subtreeLeaderIds! } } } },
              { sevaActivities: { some: { assignedLeaderId: { in: auth.subtreeLeaderIds! } } } },
            ],
          },
        ];
      }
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
            createdBy: { select: { id: true, email: true } },
            registrations: { select: { id: true, status: true, attendeeCount: true } },
            volunteers: auth.isAdmin
              ? { select: { id: true, status: true } }
              : { where: { assignedLeaderId: { in: auth.subtreeLeaderIds! } }, select: { id: true, status: true } },
            sevaActivities: auth.isAdmin
              ? { select: { id: true, status: true } }
              : { where: { assignedLeaderId: { in: auth.subtreeLeaderIds! } }, select: { id: true, status: true } },
            donations: auth.isAdmin
              ? { where: { settlementStatus: "SETTLED" }, select: { amountPaisa: true } }
              : false,
          },
        }),
      ]);

      const items = events.map((evt) => {
        const confirmedCount = evt.registrations
          .filter((r) => r.status === "CONFIRMED" || r.status === "ATTENDED")
          .reduce((sum, r) => sum + r.attendeeCount, 0);
        const waitlistCount = evt.registrations.filter((r) => r.status === "WAITLISTED").reduce((sum, r) => sum + r.attendeeCount, 0);
        const attendedCount = evt.registrations.filter((r) => r.status === "ATTENDED").reduce((sum, r) => sum + r.attendeeCount, 0);
        const totalDonationsPaisa =
          auth.isAdmin && evt.donations
            ? evt.donations.reduce((sum, d) => sum + BigInt(d.amountPaisa), BigInt(0))
            : BigInt(0);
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

      return reply.send({
        success: true,
        data: sanitizeBigInt(items),
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load admin events";
      return reply.code(500).send({ success: false, error: msg });
    }
  });

  // GET /api/admin/events/stats
  app.get("/api/admin/events/stats", async (request, reply) => {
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
        prisma.eventRegistration.findMany({ select: { status: true, attendeeCount: true } }),
        prisma.eventVolunteer.findMany({ select: { status: true } }),
        prisma.sevaActivity.findMany({ select: { status: true, priority: true } }),
        prisma.donation.findMany({
          where: { eventId: { not: null }, settlementStatus: "SETTLED" },
          select: {
            eventId: true,
            amountPaisa: true,
            event: { select: { id: true, title: true, slug: true, category: true } },
          },
        }),
      ]);

      const totalRegistrations = allRegistrations.length;
      const confirmedAttendees = allRegistrations.filter((r) => r.status === "CONFIRMED").reduce((acc, r) => acc + r.attendeeCount, 0);
      const waitlistedAttendees = allRegistrations.filter((r) => r.status === "WAITLISTED").reduce((acc, r) => acc + r.attendeeCount, 0);
      const attendedCount = allRegistrations.filter((r) => r.status === "ATTENDED").reduce((acc, r) => acc + r.attendeeCount, 0);

      const totalVolunteers = allVolunteers.length;
      const checkedInVolunteers = allVolunteers.filter((v) => v.status === "CHECKED_IN").length;
      const completedVolunteers = allVolunteers.filter((v) => v.status === "COMPLETED").length;

      const totalTasks = allTasks.length;
      const completedTasks = allTasks.filter((t) => t.status === "COMPLETED").length;
      const pendingTasks = allTasks.filter((t) => t.status === "PENDING" || t.status === "IN_PROGRESS").length;
      const urgentTasks = allTasks.filter((t) => t.priority === "URGENT" && t.status !== "COMPLETED").length;
      const taskCompletionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

      let totalEventDonationPaisa = BigInt(0);
      const eventDonationMap: Record<
        string,
        { eventId: string; title: string; slug: string; category: string; totalPaisa: bigint; donationCount: number }
      > = {};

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

      return reply.send({
        success: true,
        stats: sanitizeBigInt({
          events: { total: totalEvents, upcoming: upcomingEvents, completed: completedEvents, draft: draftEvents, cancelled: cancelledEvents },
          registrations: { total: totalRegistrations, confirmedAttendees, waitlistedAttendees, attendedCount },
          volunteers: { total: totalVolunteers, checkedIn: checkedInVolunteers, completed: completedVolunteers },
          sevaTasks: { total: totalTasks, completed: completedTasks, pending: pendingTasks, urgent: urgentTasks, completionRate: taskCompletionRate },
          financials: {
            totalAttributedDonationsPaisa: totalEventDonationPaisa.toString(),
            totalAttributedDonationsCount: eventDonations.length,
            eventDonationBreakdown,
          },
        }),
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load event stats";
      return reply.code(500).send({ success: false, error: msg });
    }
  });

  // GET /api/admin/events/volunteers
  app.get("/api/admin/events/volunteers", async (request, reply) => {
    try {
      const auth = await resolveEventAuthContext(request);
      if (auth.status !== 200) {
        return reply.code(auth.status).send({ success: false, error: auth.error });
      }

      const query = (request.query || {}) as Record<string, string | undefined>;
      const eventId = query.eventId?.trim();
      const leaderId = query.leaderId?.trim();
      const status = query.status?.trim();
      const search = query.search?.trim() || "";

      if (!auth.isAdmin && eventId) {
        const allowed = await leaderHasEventAccess(eventId, auth.subtreeLeaderIds!);
        if (!allowed) {
          return reply.code(403).send({ success: false, error: "Access denied: event is outside your assigned leadership scope." });
        }
      }

      const where: Record<string, unknown> = {};
      if (eventId) where.eventId = eventId;
      if (!auth.isAdmin) {
        if (leaderId && !auth.subtreeLeaderIds!.includes(leaderId)) {
          return reply.code(403).send({ success: false, error: "Access denied: leader is outside your subtree." });
        }
        where.assignedLeaderId = leaderId ? leaderId : { in: auth.subtreeLeaderIds! };
      } else if (leaderId) {
        where.assignedLeaderId = leaderId;
      }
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
          event: { select: { id: true, title: true, slug: true, startDate: true, status: true } },
          assignedLeader: {
            select: {
              id: true,
              leadershipLevel: true,
              supporter: { select: { id: true, displayName: true, contactPhoneE164: true } },
            },
          },
          checkedInBy: { select: { id: true, email: true } },
          assignedTasks: { select: { id: true, title: true, status: true } },
        },
      });

      return reply.send({ success: true, volunteers: sanitizeBigInt(volunteers) });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load volunteers";
      return reply.code(500).send({ success: false, error: msg });
    }
  });

  // POST /api/admin/events/volunteers
  app.post("/api/admin/events/volunteers", async (request, reply) => {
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

      const body = (request.body || {}) as Record<string, unknown>;
      const eventId = body.eventId as string | undefined;
      const volunteerName = body.volunteerName as string | undefined;
      const contactPhone = body.contactPhone as string | undefined;
      const contactEmail = body.contactEmail as string | undefined;
      const sevaArea = body.sevaArea as string | undefined;
      const roleResponsibility = body.roleResponsibility as string | undefined;
      const availabilitySchedule = body.availabilitySchedule as string | undefined;
      const assignedLeaderId = body.assignedLeaderId as string | undefined;
      const status = (body.status as string) || "ENROLLED";

      if (!eventId || !volunteerName?.trim() || !contactPhone?.trim() || !sevaArea?.trim()) {
        return reply.code(400).send({
          success: false,
          error: "Event, volunteer name, phone number, and seva area are required.",
        });
      }

      const normalizedPhone = normalizePhoneE164(contactPhone);

      const event = await prisma.event.findUnique({ where: { id: eventId } });
      if (!event) {
        return reply.code(404).send({ success: false, error: "Selected event not found." });
      }

      const existing = await prisma.eventVolunteer.findUnique({
        where: { uq_event_volunteer_phone: { eventId, contactPhone: normalizedPhone } },
      });
      if (existing) {
        return reply.code(409).send({
          success: false,
          error: "A volunteer registration already exists for this phone number and event.",
        });
      }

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
          assignedLeader: { select: { id: true, supporter: { select: { displayName: true } } } },
        },
      });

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

      return reply.code(201).send({ success: true, volunteer: sanitizeBigInt(volunteer) });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to register volunteer";
      return reply.code(500).send({ success: false, error: msg });
    }
  });

  // PATCH /api/admin/events/volunteers/:id
  app.patch("/api/admin/events/volunteers/:id", async (request, reply) => {
    try {
      const auth = await resolveEventAuthContext(request);
      if (auth.status !== 200) {
        return reply.code(auth.status).send({ success: false, error: auth.error });
      }
      const { session } = auth;

      const { id } = request.params as { id: string };
      const volunteer = await prisma.eventVolunteer.findUnique({
        where: { id },
        include: { assignedLeader: true },
      });

      if (!volunteer) {
        return reply.code(404).send({ success: false, error: "Volunteer record not found." });
      }

      if (!auth.isAdmin) {
        if (!volunteer.assignedLeaderId || !auth.subtreeLeaderIds!.includes(volunteer.assignedLeaderId)) {
          return reply.code(403).send({ success: false, error: "Unauthorized access to volunteer record." });
        }
      }

      const body = (request.body || {}) as Record<string, unknown>;
      if (!auth.isAdmin && body.assignedLeaderId !== undefined) {
        const nextLeaderId = (body.assignedLeaderId as string | null) || null;
        if (!nextLeaderId || !auth.subtreeLeaderIds!.includes(nextLeaderId)) {
          return reply.code(403).send({ success: false, error: "Leaders cannot reassign volunteers outside their subtree." });
        }
      }
      const updateData: Record<string, unknown> = {};

      if (body.status !== undefined && Object.values(VolunteerStatus).includes(body.status as VolunteerStatus)) {
        updateData.status = body.status as VolunteerStatus;
        if (body.status === "CHECKED_IN") {
          if (!volunteer.checkedInAt) updateData.checkedInAt = new Date();
          updateData.checkedInById = session.userId;
        } else if (body.undoCheckIn === true || (volunteer.status === "CHECKED_IN" && body.status === "ASSIGNED")) {
          updateData.checkedInAt = null;
          updateData.checkedInById = null;
        }
      }
      if (body.assignedLeaderId !== undefined) updateData.assignedLeaderId = (body.assignedLeaderId as string) || null;
      if (body.sevaArea !== undefined) updateData.sevaArea = (body.sevaArea as string).trim();
      if (body.roleResponsibility !== undefined) updateData.roleResponsibility = (body.roleResponsibility as string | null)?.trim() || null;
      if (body.availabilitySchedule !== undefined) updateData.availabilitySchedule = (body.availabilitySchedule as string | null)?.trim() || null;

      const updated = await prisma.eventVolunteer.update({
        where: { id },
        data: updateData,
        include: {
          event: { select: { id: true, title: true } },
          assignedLeader: { select: { id: true, supporter: { select: { displayName: true } } } },
          checkedInBy: { select: { id: true, email: true } },
        },
      });

      const auditAction =
        body.status === "ASSIGNED" && volunteer.status === "ENROLLED"
          ? "VOLUNTEER_APPROVED"
          : body.status === "CANCELLED" && volunteer.status !== "CANCELLED"
          ? "VOLUNTEER_REJECTED"
          : body.status === "CHECKED_IN" && volunteer.status !== "CHECKED_IN"
          ? "VOLUNTEER_CHECKED_IN"
          : "VOLUNTEER_UPDATED";

      await recordAuditLog({
        actorUserId: session.userId,
        action: auditAction,
        targetEntity: "EventVolunteer",
        targetId: volunteer.id,
        sanitizedDiff: updateData,
      });

      if (body.status === "ASSIGNED" && volunteer.status !== "ASSIGNED") {
        let devoteeUserId: string | null = null;
        if (volunteer.supporterId) {
          const acc = await prisma.accountSupporterAccess.findFirst({
            where: { supporterId: volunteer.supporterId, accessType: "PRIMARY_OWNER", isActive: true },
            select: { userAccountId: true },
          });
          devoteeUserId = acc?.userAccountId || null;
        } else {
          const phoneAssoc = await prisma.userPhoneAssociation.findFirst({
            where: { phoneE164: volunteer.contactPhone },
            select: { userAccountId: true },
          });
          devoteeUserId = phoneAssoc?.userAccountId || null;
        }
        if (devoteeUserId) {
          await prisma.notification.create({
            data: {
              userId: devoteeUserId,
              type: "VOLUNTEER_APPROVED",
              title: "Volunteer Seva Approved",
              body: `Your volunteer application (${updated.sevaArea}) for "${updated.event.title}" has been approved.`,
            },
          });
        }
      }

      return reply.send({ success: true, volunteer: sanitizeBigInt(updated) });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update volunteer";
      return reply.code(500).send({ success: false, error: msg });
    }
  });

  // GET /api/admin/events/seva-tasks
  app.get("/api/admin/events/seva-tasks", async (request, reply) => {
    try {
      const auth = await resolveEventAuthContext(request);
      if (auth.status !== 200) {
        return reply.code(auth.status).send({ success: false, error: auth.error });
      }

      const query = (request.query || {}) as Record<string, string | undefined>;
      const eventId = query.eventId?.trim();
      const leaderId = query.leaderId?.trim();
      const volunteerId = query.volunteerId?.trim();
      const status = query.status?.trim();
      const priority = query.priority?.trim();

      if (!auth.isAdmin && eventId) {
        const allowed = await leaderHasEventAccess(eventId, auth.subtreeLeaderIds!);
        if (!allowed) {
          return reply.code(403).send({ success: false, error: "Access denied: event is outside your assigned leadership scope." });
        }
      }

      const where: Record<string, unknown> = {};
      if (eventId) where.eventId = eventId;
      if (!auth.isAdmin) {
        if (leaderId && !auth.subtreeLeaderIds!.includes(leaderId)) {
          return reply.code(403).send({ success: false, error: "Access denied: leader is outside your subtree." });
        }
        where.assignedLeaderId = leaderId ? leaderId : { in: auth.subtreeLeaderIds! };
      } else if (leaderId) {
        where.assignedLeaderId = leaderId;
      }
      if (volunteerId) where.assignedVolunteerId = volunteerId;
      if (status && Object.values(TaskStatus).includes(status as TaskStatus)) where.status = status as TaskStatus;
      if (priority && Object.values(TaskPriority).includes(priority as TaskPriority)) where.priority = priority as TaskPriority;

      const tasks = await prisma.sevaActivity.findMany({
        where,
        orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
        include: {
          event: { select: { id: true, title: true, slug: true, startDate: true } },
          assignedLeader: {
            select: { id: true, leadershipLevel: true, supporter: { select: { displayName: true } } },
          },
          assignedVolunteer: {
            select: { id: true, volunteerName: true, contactPhone: true, sevaArea: true },
          },
        },
      });

      return reply.send({ success: true, tasks: sanitizeBigInt(tasks) });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load seva tasks";
      return reply.code(500).send({ success: false, error: msg });
    }
  });

  // POST /api/admin/events/seva-tasks
  app.post("/api/admin/events/seva-tasks", async (request, reply) => {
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

      const body = (request.body || {}) as Record<string, unknown>;
      const eventId = body.eventId as string | undefined;
      const assignedLeaderId = body.assignedLeaderId as string | undefined;
      const assignedVolunteerId = body.assignedVolunteerId as string | undefined;
      const title = body.title as string | undefined;
      const description = body.description as string | undefined;
      const sevaCategory = body.sevaCategory as string | undefined;
      const priority = (body.priority as string) || "MEDIUM";
      const status = (body.status as string) || "PENDING";
      const checklists = body.checklists as Prisma.InputJsonValue | undefined;
      const dueDate = body.dueDate as string | undefined;

      if (!title?.trim() || !sevaCategory?.trim()) {
        return reply.code(400).send({
          success: false,
          error: "Task title and seva category are required.",
        });
      }

      const task = await prisma.sevaActivity.create({
        data: {
          eventId: eventId || null,
          assignedLeaderId: assignedLeaderId || null,
          assignedVolunteerId: assignedVolunteerId || null,
          title: title.trim(),
          description: description?.trim() || null,
          sevaCategory: sevaCategory.trim(),
          priority: priority as TaskPriority,
          status: status as TaskStatus,
          checklists: checklists ?? Prisma.JsonNull,
          dueDate: dueDate ? new Date(dueDate) : null,
        },
        include: {
          event: { select: { id: true, title: true } },
          assignedLeader: { select: { id: true, supporterId: true, supporter: { select: { displayName: true } } } },
          assignedVolunteer: { select: { id: true, volunteerName: true } },
        },
      });

      await recordAuditLog({
        actorUserId: session.userId,
        action: "SEVA_TASK_CREATED",
        targetEntity: "SevaActivity",
        targetId: task.id,
        sanitizedDiff: {
          title: task.title,
          priority: task.priority,
          sevaCategory: task.sevaCategory,
          assignedLeaderId: task.assignedLeaderId,
          assignedVolunteerId: task.assignedVolunteerId,
        },
      });

      if (task.assignedLeader?.supporterId) {
        const leaderAcct = await prisma.accountSupporterAccess.findFirst({
          where: { supporterId: task.assignedLeader.supporterId, accessType: "PRIMARY_OWNER", isActive: true },
          select: { userAccountId: true },
        });
        if (leaderAcct) {
          await prisma.notification.create({
            data: {
              userId: leaderAcct.userAccountId,
              type: "SEVA_TASK",
              title: "New Seva Task Assigned",
              body: `Task "${task.title}" (${task.sevaCategory}) has been assigned to you.`,
            },
          });
        }
      }

      return reply.code(201).send({ success: true, task: sanitizeBigInt(task) });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to create seva task";
      return reply.code(500).send({ success: false, error: msg });
    }
  });

  // PATCH /api/admin/events/seva-tasks/:id
  app.patch("/api/admin/events/seva-tasks/:id", async (request, reply) => {
    try {
      const auth = await resolveEventAuthContext(request);
      if (auth.status !== 200) {
        return reply.code(auth.status).send({ success: false, error: auth.error });
      }
      const { session } = auth;

      const { id } = request.params as { id: string };
      const task = await prisma.sevaActivity.findUnique({ where: { id }, include: { assignedLeader: true } });

      if (!task) {
        return reply.code(404).send({ success: false, error: "Seva task not found." });
      }

      if (!auth.isAdmin) {
        if (!task.assignedLeaderId || !auth.subtreeLeaderIds!.includes(task.assignedLeaderId)) {
          return reply.code(403).send({ success: false, error: "Unauthorized access to seva task." });
        }
      }

      const body = (request.body || {}) as Record<string, unknown>;
      if (!auth.isAdmin && body.assignedLeaderId !== undefined) {
        const nextLeaderId = (body.assignedLeaderId as string | null) || null;
        if (!nextLeaderId || !auth.subtreeLeaderIds!.includes(nextLeaderId)) {
          return reply.code(403).send({ success: false, error: "Leaders cannot reassign seva tasks outside their subtree." });
        }
      }
      const updateData: Record<string, unknown> = {};

      if (body.status !== undefined && Object.values(TaskStatus).includes(body.status as TaskStatus)) {
        updateData.status = body.status as TaskStatus;
        if (body.status === "COMPLETED" && !task.completedAt) updateData.completedAt = new Date();
        else if (body.status !== "COMPLETED") updateData.completedAt = null;
      }
      if (body.priority !== undefined && Object.values(TaskPriority).includes(body.priority as TaskPriority)) {
        updateData.priority = body.priority as TaskPriority;
      }
      if (body.title !== undefined) updateData.title = (body.title as string).trim();
      if (body.description !== undefined) updateData.description = (body.description as string | null)?.trim() || null;
      if (body.sevaCategory !== undefined) updateData.sevaCategory = (body.sevaCategory as string).trim();
      if (body.checklists !== undefined) updateData.checklists = body.checklists;
      if (body.dueDate !== undefined) updateData.dueDate = body.dueDate ? new Date(body.dueDate as string) : null;
      if (body.assignedLeaderId !== undefined) updateData.assignedLeaderId = (body.assignedLeaderId as string) || null;
      if (body.assignedVolunteerId !== undefined) updateData.assignedVolunteerId = (body.assignedVolunteerId as string) || null;

      const updated = await prisma.sevaActivity.update({
        where: { id },
        data: updateData,
        include: {
          event: { select: { id: true, title: true } },
          assignedLeader: { select: { id: true, supporter: { select: { displayName: true } } } },
          assignedVolunteer: { select: { id: true, volunteerName: true } },
        },
      });

      await recordAuditLog({
        actorUserId: session.userId,
        action: "SEVA_TASK_UPDATED",
        targetEntity: "SevaActivity",
        targetId: task.id,
        sanitizedDiff: updateData,
      });

      return reply.send({ success: true, task: sanitizeBigInt(updated) });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update seva task";
      return reply.code(500).send({ success: false, error: msg });
    }
  });

  // GET /api/admin/events/:id/registrations (Admin/authorized Leader event registrations + check-in lookup)
  app.get("/api/admin/events/:id/registrations", async (request, reply) => {
    try {
      const auth = await resolveEventAuthContext(request);
      if (auth.status !== 200) {
        return reply.code(auth.status).send({ success: false, error: auth.error });
      }

      const { id } = request.params as { id: string };
      if (!auth.isAdmin) {
        const allowed = await leaderHasEventAccess(id, auth.subtreeLeaderIds!);
        if (!allowed) {
          return reply.code(403).send({ success: false, error: "Access denied: event is outside your assigned leadership scope." });
        }
      }

      const event = await prisma.event.findUnique({
        where: { id },
        select: {
          id: true,
          slug: true,
          title: true,
          category: true,
          venue: true,
          startDate: true,
          endDate: true,
          capacity: true,
          status: true,
        },
      });
      if (!event) {
        return reply.code(404).send({ success: false, error: "Event not found." });
      }

      const query = (request.query || {}) as Record<string, string | undefined>;
      const search = query.search?.trim();
      const status = query.status?.trim();

      const where: Prisma.EventRegistrationWhereInput = { eventId: id };
      if (status && Object.values(RegistrationStatus).includes(status as RegistrationStatus)) {
        where.status = status as RegistrationStatus;
      }
      if (search) {
        where.OR = [
          { participantName: { contains: search, mode: "insensitive" } },
          { contactPhone: { contains: search } },
          { registrationNumber: { contains: search, mode: "insensitive" } },
          { city: { contains: search, mode: "insensitive" } },
        ];
      }

      const [registrations, allActiveRegs] = await Promise.all([
        prisma.eventRegistration.findMany({
          where,
          orderBy: { registeredAt: "desc" },
          include: {
            checkedInBy: { select: { id: true, email: true } },
            supporter: {
              select: {
                id: true,
                displayName: true,
                city: true,
                leaderLinks: {
                  where: { status: "ACTIVE" },
                  orderBy: { isPrimary: "desc" },
                  take: 1,
                  select: {
                    leaderNode: {
                      select: {
                        id: true,
                        supporter: { select: { displayName: true } },
                      },
                    },
                  },
                },
              },
            },
          },
        }),
        prisma.eventRegistration.findMany({
          where: { eventId: id, status: { in: ["CONFIRMED", "ATTENDED"] } },
          select: { status: true, attendeeCount: true },
        }),
      ]);

      const capacityUsed = allActiveRegs.reduce((sum, r) => sum + r.attendeeCount, 0);
      const checkedInCount = allActiveRegs
        .filter((r) => r.status === "ATTENDED")
        .reduce((sum, r) => sum + r.attendeeCount, 0);

      return reply.send({
        success: true,
        event: sanitizeBigInt(event),
        capacityUsed,
        checkedInCount,
        registrations: sanitizeBigInt(registrations),
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load event registrations";
      return reply.code(500).send({ success: false, error: msg });
    }
  });

  // POST /api/admin/events/registrations/:regId/check-in (Mark checked-in or undo)
  app.post("/api/admin/events/registrations/:regId/check-in", async (request, reply) => {
    try {
      const auth = await resolveEventAuthContext(request);
      if (auth.status !== 200) {
        return reply.code(auth.status).send({ success: false, error: auth.error });
      }

      const { regId } = request.params as { regId: string };
      const body = ((request.body || {}) as Record<string, string | undefined>);
      const action = body.action === "UNDO" ? "UNDO" : "CHECK_IN";

      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(regId);
      const registration = await prisma.eventRegistration.findFirst({
        where: isUuid ? { OR: [{ id: regId }, { registrationNumber: regId }] } : { registrationNumber: regId },
      });

      if (!registration) {
        return reply.code(404).send({ success: false, error: "Registration not found." });
      }

      if (!auth.isAdmin) {
        const allowed = await leaderHasEventAccess(registration.eventId, auth.subtreeLeaderIds!);
        if (!allowed) {
          return reply.code(403).send({ success: false, error: "Access denied: event is outside your assigned leadership scope." });
        }
      }

      if (registration.status === "CANCELLED") {
        return reply.code(400).send({ success: false, error: "Cannot check in a cancelled registration." });
      }

      const updated = await prisma.eventRegistration.update({
        where: { id: registration.id },
        data:
          action === "CHECK_IN"
            ? {
                status: RegistrationStatus.ATTENDED,
                checkedInAt: new Date(),
                checkedInById: auth.session.userId,
              }
            : {
                status: RegistrationStatus.CONFIRMED,
                checkedInAt: null,
                checkedInById: null,
              },
        include: {
          checkedInBy: { select: { id: true, email: true } },
          supporter: {
            select: {
              id: true,
              displayName: true,
              city: true,
              leaderLinks: {
                where: { status: "ACTIVE" },
                orderBy: { isPrimary: "desc" },
                take: 1,
                select: {
                  leaderNode: {
                    select: { id: true, supporter: { select: { displayName: true } } },
                  },
                },
              },
            },
          },
        },
      });

      await recordAuditLog({
        actorUserId: auth.session.userId,
        action: action === "CHECK_IN" ? "EVENT_REGISTRATION_CHECKED_IN" : "EVENT_REGISTRATION_CHECKIN_UNDONE",
        targetEntity: "EventRegistration",
        targetId: registration.id,
        sanitizedDiff: {
          eventId: registration.eventId,
          registrationNumber: registration.registrationNumber,
          participantName: registration.participantName,
          action,
        },
      });

      return reply.send({
        success: true,
        registration: sanitizeBigInt(updated),
        message: action === "CHECK_IN" ? "Devotee checked in successfully." : "Check-in undone.",
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update check-in status";
      return reply.code(500).send({ success: false, error: msg });
    }
  });

  // GET /api/admin/events/notifications
  app.get("/api/admin/events/notifications", async (request, reply) => {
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

      const query = (request.query || {}) as Record<string, string | undefined>;
      const eventId = query.eventId?.trim();
      const limit = Math.min(100, Math.max(1, parseInt(query.limit || "50", 10)));

      const where: Record<string, unknown> = {};
      if (eventId) where.eventId = eventId;

      const logs = await prisma.eventNotificationLog.findMany({
        where,
        take: limit,
        orderBy: { dispatchedAt: "desc" },
        include: {
          event: { select: { id: true, title: true } },
          registration: { select: { id: true, registrationNumber: true, participantName: true } },
        },
      });

      return reply.send({
        success: true,
        simulationNotice:
          "All notification dispatches are SIMULATED ONLY. No external SMS, WhatsApp or email APIs were invoked.",
        logs: sanitizeBigInt(logs),
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load notification logs";
      return reply.code(500).send({ success: false, error: msg });
    }
  });
}
