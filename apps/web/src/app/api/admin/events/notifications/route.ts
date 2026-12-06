import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/session";
import { sanitizeBigInt } from "@/lib/bigint";

/**
 * GET /api/admin/events/notifications
 * Lists simulated notification logs.
 * Clearly marks every entry with explicit simulation notices.
 */
export async function GET(req: NextRequest) {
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

    const { searchParams } = new URL(req.url);
    const eventId = searchParams.get("eventId")?.trim();
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "50", 10)));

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

    return NextResponse.json({
      success: true,
      simulationNotice: "All notification dispatches are SIMULATED ONLY. No external SMS, WhatsApp or email APIs were invoked.",
      logs: sanitizeBigInt(logs),
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to load notification logs";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
