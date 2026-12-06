import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/session";
import { sanitizeBigInt } from "@/lib/bigint";

/**
 * GET /api/admin/leaders/[id]/history
 * Retrieves full chronological hierarchy and appointment history for a leader.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Authentication required" }, { status: 401 });
    }

    const { id } = await params;

    const history = await prisma.leaderHierarchyHistory.findMany({
      where: { leaderNodeId: id },
      orderBy: { effectiveFrom: "desc" },
      include: {
        changedBy: {
          select: {
            id: true,
            phoneAssociations: { where: { isPrimary: true }, select: { phoneE164: true } },
          },
        },
        previousParent: {
          select: {
            id: true,
            leadershipLevel: true,
            supporter: { select: { displayName: true } },
          },
        },
        newParent: {
          select: {
            id: true,
            leadershipLevel: true,
            supporter: { select: { displayName: true } },
          },
        },
      },
    });

    return NextResponse.json(
      sanitizeBigInt({
        success: true,
        total: history.length,
        history,
      })
    );
  } catch (err: unknown) {
    const error = err as Error;
    console.error("[ADMIN-LEADER-HISTORY-ERROR]", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
