import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/session";
import { sanitizeBigInt } from "@/lib/bigint";
import { recordAuditLog } from "@/lib/audit";
import { hashPanBlindIndex } from "@/lib/financial";

/**
 * POST /api/donations/claims
 * Submit a request to claim guest donation history to the devotee's supporter account.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Authentication required to claim donations." }, { status: 401 });
    }

    // Resolve Supporter ID
    const user = await prisma.userAccount.findUnique({
      where: { id: session.userId },
      include: {
        supporterAccesses: {
          where: { isActive: true, accessType: "PRIMARY_OWNER" },
          select: { supporterId: true, supporter: { select: { displayName: true } } },
        },
      },
    });

    const supporterId = user?.supporterAccesses[0]?.supporterId;
    if (!supporterId) {
      return NextResponse.json({ success: false, error: "No supporter profile found for your account." }, { status: 400 });
    }

    const body = await req.json();
    const { donorPhone, receiptNumber, pan, notes } = body;

    // Search for the target unclaimed donor record
    let donor = null;
    if (pan && pan.trim()) {
      const blindIndex = hashPanBlindIndex(pan.trim());
      donor = await prisma.donor.findFirst({
        where: { panBlindIndex: blindIndex, supporterId: null },
      });
    }

    if (!donor && donorPhone && donorPhone.trim()) {
      donor = await prisma.donor.findFirst({
        where: { contactPhone: donorPhone.trim(), supporterId: null },
      });
    }

    if (!donor && receiptNumber && receiptNumber.trim()) {
      const receipt = await prisma.donationReceipt.findUnique({
        where: { receiptNumber: receiptNumber.trim().toUpperCase() },
        include: { donation: { include: { donor: true } } },
      });
      if (receipt && !receipt.donation.donor.supporterId) {
        donor = receipt.donation.donor;
      }
    }

    if (!donor) {
      return NextResponse.json(
        {
          success: false,
          error: "No unclaimed donor records matched the provided phone, receipt, or PAN coordinates.",
        },
        { status: 404 }
      );
    }

    // Check if pending claim already exists
    const existingClaim = await prisma.donorClaimRequest.findFirst({
      where: {
        donorId: donor.id,
        supporterId,
        status: { in: ["PENDING_VERIFICATION", "PENDING_FINANCE_REVIEW"] },
      },
    });

    if (existingClaim) {
      return NextResponse.json(
        { success: false, error: "A pending claim request for this donor record is already under review." },
        { status: 409 }
      );
    }

    const claim = await prisma.donorClaimRequest.create({
      data: {
        donorId: donor.id,
        supporterId,
        verificationMethod: pan ? "AUTOMATIC_PAN_OTP_MATCH" : "RECEIPT_PROOF",
        status: "PENDING_FINANCE_REVIEW",
        evidencePayload: {
          providedPhone: donorPhone || null,
          receiptNumber: receiptNumber || null,
          notes: notes || null,
          submittedAt: new Date().toISOString(),
        },
      },
    });

    await recordAuditLog({
      actorUserId: session.userId,
      action: "DONOR_CLAIM_REQUESTED",
      targetEntity: "donor_claim_requests",
      targetId: claim.id,
      clientIp: req.headers.get("x-forwarded-for") || "127.0.0.1",
      sanitizedDiff: {
        claimId: claim.id,
        donorId: donor.id,
        supporterId,
        verificationMethod: claim.verificationMethod,
      },
    });

    return NextResponse.json(
      sanitizeBigInt({
        success: true,
        message: "Your donation claim request has been submitted to sanctuary finance review.",
        claim,
      }),
      { status: 201 }
    );
  } catch (err: unknown) {
    const error = err as Error;
    console.error("[CLAIM-POST-ERROR]", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

/**
 * GET /api/donations/claims
 * Returns claim requests submitted by the logged-in supporter.
 */
export async function GET() {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Authentication required" }, { status: 401 });
    }

    const user = await prisma.userAccount.findUnique({
      where: { id: session.userId },
      include: {
        supporterAccesses: {
          where: { isActive: true },
          select: { supporterId: true },
        },
      },
    });

    const supporterIds = user?.supporterAccesses.map((a) => a.supporterId) || [];

    const claims = await prisma.donorClaimRequest.findMany({
      where: { supporterId: { in: supporterIds } },
      orderBy: { createdAt: "desc" },
      include: {
        donor: {
          select: {
            legalName: true,
            contactPhone: true,
            _count: { select: { donations: true } },
          },
        },
      },
    });

    return NextResponse.json(
      sanitizeBigInt({
        success: true,
        claims,
      })
    );
  } catch (err: unknown) {
    const error = err as Error;
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
