import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/session";
import { sanitizeBigInt } from "@/lib/bigint";
import { recordAuditLog } from "@/lib/audit";
import { ClaimStatus } from "@prisma/client";

/**
 * PATCH /api/admin/donations/claims/[id]
 * Reviews and resolves a donor claim request (APPROVED or REJECTED).
 * When approved, links donor.supporterId to devotee supporterId.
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
      where: { id: session.userId },
      include: { userRoles: true },
    });
    const roles = user?.userRoles.map((r) => r.roleId) || [];
    if (!roles.includes("ADMIN")) {
      return NextResponse.json({ success: false, error: "Requires administrator privileges." }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();
    const { status, rejectionReason } = body;

    if (!["APPROVED", "REJECTED"].includes(status)) {
      return NextResponse.json(
        { success: false, error: "Status must be either APPROVED or REJECTED." },
        { status: 400 }
      );
    }

    const claim = await prisma.donorClaimRequest.findUnique({
      where: { id },
      include: {
        donor: true,
        supporter: { select: { displayName: true } },
      },
    });

    if (!claim) {
      return NextResponse.json({ success: false, error: "Claim request not found." }, { status: 404 });
    }

    if (claim.status === "APPROVED" || claim.status === "REJECTED") {
      return NextResponse.json(
        { success: false, error: `Claim is already in terminal state ${claim.status}.` },
        { status: 400 }
      );
    }

    const now = new Date();

    const result = await prisma.$transaction(async (tx) => {
      // Update claim request
      const updatedClaim = await tx.donorClaimRequest.update({
        where: { id },
        data: {
          status: status as ClaimStatus,
          reviewedByUserId: session.userId,
          reviewedAt: now,
          rejectionReason: status === "REJECTED" ? rejectionReason || "Rejected by finance review." : null,
        },
      });

      // If approved, update donor record to link to supporter
      if (status === "APPROVED") {
        await tx.donor.update({
          where: { id: claim.donorId },
          data: {
            supporterId: claim.supporterId,
          },
        });
      }

      return updatedClaim;
    });

    await recordAuditLog({
      actorUserId: session.userId,
      action: status === "APPROVED" ? "DONOR_CLAIM_APPROVED" : "DONOR_CLAIM_REJECTED",
      targetEntity: "donor_claim_requests",
      targetId: id,
      clientIp: req.headers.get("x-forwarded-for") || "127.0.0.1",
      sanitizedDiff: {
        claimId: id,
        donorId: claim.donorId,
        supporterId: claim.supporterId,
        supporterName: claim.supporter.displayName,
        status,
        rejectionReason: status === "REJECTED" ? rejectionReason : null,
      },
    });

    return NextResponse.json(
      sanitizeBigInt({
        success: true,
        message: `Claim request ${status.toLowerCase()} successfully.`,
        claim: result,
      })
    );
  } catch (err: unknown) {
    const error = err as Error;
    console.error("[CLAIM-REVIEW-ERROR]", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
