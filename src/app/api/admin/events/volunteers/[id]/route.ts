import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/session";
import { recordAuditLog } from "@/lib/audit";
import { sanitizeBigInt } from "@/lib/bigint";
import { VolunteerStatus } from "@prisma/client";

/**
 * PATCH /api/admin/events/volunteers/[id]
 * Updates volunteer status, check-in timestamp, leader assignment, and responsibility.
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
    const volunteer = await prisma.eventVolunteer.findUnique({
      where: { id },
      include: { assignedLeader: true },
    });

    if (!volunteer) {
      return NextResponse.json({ success: false, error: "Volunteer record not found." }, { status: 404 });
    }

    // If not admin, check if the current user is the assigned leader
    if (!isAdmin) {
      const currentSupporterIds = user?.supporterAccesses.map((a) => a.supporterId) || [];
      if (!volunteer.assignedLeader?.supporterId || !currentSupporterIds.includes(volunteer.assignedLeader.supporterId)) {
        return NextResponse.json({ success: false, error: "Unauthorized access to volunteer record." }, { status: 403 });
      }
    }

    const body = await req.json();
    const updateData: Record<string, unknown> = {};

    if (body.status !== undefined && Object.values(VolunteerStatus).includes(body.status)) {
      updateData.status = body.status as VolunteerStatus;
      if (body.status === "CHECKED_IN" && !volunteer.checkedInAt) {
        updateData.checkedInAt = new Date();
      }
    }

    if (body.assignedLeaderId !== undefined) updateData.assignedLeaderId = body.assignedLeaderId || null;
    if (body.sevaArea !== undefined) updateData.sevaArea = body.sevaArea.trim();
    if (body.roleResponsibility !== undefined) updateData.roleResponsibility = body.roleResponsibility?.trim() || null;
    if (body.availabilitySchedule !== undefined) updateData.availabilitySchedule = body.availabilitySchedule?.trim() || null;

    const updated = await prisma.eventVolunteer.update({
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
      },
    });

    // Record audit log
    await recordAuditLog({
      actorUserId: session.userId,
      action: "VOLUNTEER_UPDATED",
      targetEntity: "EventVolunteer",
      targetId: volunteer.id,
      sanitizedDiff: updateData,
    });

    return NextResponse.json({ success: true, volunteer: sanitizeBigInt(updated) });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to update volunteer";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
