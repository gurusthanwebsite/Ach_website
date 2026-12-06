import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/session";
import { recordAuditLog } from "@/lib/audit";
import { sanitizeBigInt } from "@/lib/bigint";
import { TaskStatus, TaskPriority } from "@prisma/client";

/**
 * PATCH /api/admin/events/seva-tasks/[id]
 * Updates a seva task status, checklist items, completion timestamp, and assignments.
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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

    const { id } = await params;
    const task = await prisma.sevaActivity.findUnique({
      where: { id },
      include: { assignedLeader: true },
    });

    if (!task) {
      return NextResponse.json({ success: false, error: "Seva task not found." }, { status: 404 });
    }

    // Authorization: if not admin, must be the assigned leader
    if (!isAdmin) {
      const currentSupporterIds = user?.supporterAccesses.map((a) => a.supporterId) || [];
      if (!task.assignedLeader?.supporterId || !currentSupporterIds.includes(task.assignedLeader.supporterId)) {
        return NextResponse.json({ success: false, error: "Unauthorized access to seva task." }, { status: 403 });
      }
    }

    const body = await req.json();
    const updateData: Record<string, unknown> = {};

    if (body.status !== undefined && Object.values(TaskStatus).includes(body.status)) {
      updateData.status = body.status as TaskStatus;
      if (body.status === "COMPLETED" && !task.completedAt) {
        updateData.completedAt = new Date();
      } else if (body.status !== "COMPLETED") {
        updateData.completedAt = null;
      }
    }

    if (body.priority !== undefined && Object.values(TaskPriority).includes(body.priority)) {
      updateData.priority = body.priority as TaskPriority;
    }

    if (body.title !== undefined) updateData.title = body.title.trim();
    if (body.description !== undefined) updateData.description = body.description?.trim() || null;
    if (body.sevaCategory !== undefined) updateData.sevaCategory = body.sevaCategory.trim();
    if (body.checklists !== undefined) updateData.checklists = body.checklists;
    if (body.dueDate !== undefined) updateData.dueDate = body.dueDate ? new Date(body.dueDate) : null;
    if (body.assignedLeaderId !== undefined) updateData.assignedLeaderId = body.assignedLeaderId || null;
    if (body.assignedVolunteerId !== undefined) updateData.assignedVolunteerId = body.assignedVolunteerId || null;

    const updated = await prisma.sevaActivity.update({
      where: { id },
      data: updateData,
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
      action: "SEVA_TASK_UPDATED",
      targetEntity: "SevaActivity",
      targetId: task.id,
      sanitizedDiff: updateData,
    });

    return NextResponse.json({ success: true, task: sanitizeBigInt(updated) });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to update seva task";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
