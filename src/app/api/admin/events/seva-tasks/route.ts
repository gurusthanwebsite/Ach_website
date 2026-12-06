import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/session";
import { recordAuditLog } from "@/lib/audit";
import { sanitizeBigInt } from "@/lib/bigint";
import { TaskPriority, TaskStatus } from "@prisma/client";

/**
 * GET /api/admin/events/seva-tasks
 * Lists seva activities with optional filtering by eventId, leaderId, volunteerId, status, priority.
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
    const volunteerId = searchParams.get("volunteerId")?.trim();
    const status = searchParams.get("status")?.trim();
    const priority = searchParams.get("priority")?.trim();

    const where: Record<string, unknown> = {};

    if (eventId) where.eventId = eventId;
    if (leaderId) where.assignedLeaderId = leaderId;
    if (volunteerId) where.assignedVolunteerId = volunteerId;
    if (status && Object.values(TaskStatus).includes(status as TaskStatus)) {
      where.status = status as TaskStatus;
    }
    if (priority && Object.values(TaskPriority).includes(priority as TaskPriority)) {
      where.priority = priority as TaskPriority;
    }

    const tasks = await prisma.sevaActivity.findMany({
      where,
      orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
      include: {
        event: {
          select: { id: true, title: true, slug: true, startDate: true },
        },
        assignedLeader: {
          select: {
            id: true,
            leadershipLevel: true,
            supporter: { select: { displayName: true } },
          },
        },
        assignedVolunteer: {
          select: {
            id: true,
            volunteerName: true,
            contactPhone: true,
            sevaArea: true,
          },
        },
      },
    });

    return NextResponse.json({ success: true, tasks: sanitizeBigInt(tasks) });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to load seva tasks";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

/**
 * POST /api/admin/events/seva-tasks
 * Creates a new seva task with priorities, checklist items, and assignments.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Authentication required" }, { status: 401 });
    }

    const user = await prisma.userAccount.findUnique({
      where: { id: session.userId, isActive: true },
      include: {
        userRoles: true,
        supporterAccesses: { where: { isActive: true } },
      },
    });
    const roles = user?.userRoles.map((r) => r.roleId) || [];
    const isAdmin = roles.includes("ADMIN") || roles.includes("LEAD");

    const body = await req.json();
    const {
      eventId,
      assignedLeaderId,
      assignedVolunteerId,
      title,
      description,
      sevaCategory,
      priority = "MEDIUM",
      status = "PENDING",
      checklists,
      dueDate,
    } = body;

    if (!title?.trim() || !sevaCategory?.trim()) {
      return NextResponse.json(
        { success: false, error: "Task title and seva category are required." },
        { status: 400 }
      );
    }

    // Leader authorization check: if not admin, can only create tasks for their own leader node
    if (!isAdmin) {
      const currentSupporterId = user?.supporterAccesses[0]?.supporterId;
      const leaderNode = await prisma.leaderNetworkNode.findUnique({
        where: { supporterId: currentSupporterId },
      });
      if (!leaderNode || (assignedLeaderId && assignedLeaderId !== leaderNode.id)) {
        return NextResponse.json({ success: false, error: "Unauthorized to assign tasks outside your node." }, { status: 403 });
      }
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
        checklists: checklists || null,
        dueDate: dueDate ? new Date(dueDate) : null,
      },
      include: {
        event: { select: { id: true, title: true } },
        assignedLeader: {
          select: {
            id: true,
            supporter: { select: { displayName: true } },
          },
        },
        assignedVolunteer: {
          select: { id: true, volunteerName: true },
        },
      },
    });

    // Record audit log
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

    return NextResponse.json({ success: true, task: sanitizeBigInt(task) }, { status: 201 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to create seva task";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
