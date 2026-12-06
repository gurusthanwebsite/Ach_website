import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/session";
import { sanitizeBigInt } from "@/lib/bigint";
import { paisaToRupees, formatINR } from "@/lib/financial";
import { recordAuditLog } from "@/lib/audit";

/**
 * GET /api/admin/donations/[id]/receipt
 * Retrieves full receipt details for viewing or printing.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const donation = await prisma.donation.findUnique({
      where: { id },
      include: {
        donor: true,
        receipt: true,
        transactions: {
          where: { status: "SUCCESS" },
          take: 1,
        },
        referralCode: {
          include: {
            leaderNode: {
              include: { supporter: { select: { displayName: true } } },
            },
          },
        },
      },
    });

    if (!donation || !donation.receipt) {
      return NextResponse.json({ success: false, error: "Receipt not found for this donation." }, { status: 404 });
    }

    const amountRupees = paisaToRupees(donation.amountPaisa);

    return NextResponse.json(
      sanitizeBigInt({
        success: true,
        receipt: {
          receiptNumber: donation.receipt.receiptNumber,
          approvalStatus: donation.receipt.approvalStatus,
          is80gCompliant: donation.receipt.is80gCompliant,
          issuedAt: donation.receipt.issuedAt || donation.receipt.createdAt,
          institution: {
            name: "GURUSTHAN ARUNACHALAM",
            organization: "Vasudhaika Foundation",
            location: "Tiruvannamalai, Tamil Nadu, India",
            purposeDeclaration: "Spiritual Seva & Annadanam Sanctuary Contribution",
          },
          donation: {
            id: donation.id,
            amountRupees,
            amountFormatted: formatINR(amountRupees),
            purpose: donation.purpose,
            createdAt: donation.createdAt,
            paymentMethod: donation.transactions[0]?.gatewayName || "ONLINE",
            gatewayPaymentId: donation.transactions[0]?.gatewayPaymentId || "—",
          },
          donor: {
            name: donation.donor.legalName,
            phone: donation.donor.contactPhone,
            email: donation.donor.contactEmail,
            city: donation.donor.city,
            country: donation.donor.country,
            panLastFour: donation.donor.panLastFour ? `XXXXXX${donation.donor.panLastFour}` : null,
          },
          referral: donation.referralCode
            ? {
                code: donation.referralCode.code,
                leader: donation.referralCode.leaderNode?.supporter?.displayName,
              }
            : null,
        },
      })
    );
  } catch (err: unknown) {
    const error = err as Error;
    console.error("[RECEIPT-GET-ERROR]", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

/**
 * PATCH /api/admin/donations/[id]/receipt
 * Update receipt status (ISSUED, VOID).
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
      return NextResponse.json({ success: false, error: "Requires administrator role." }, { status: 403 });
    }

    const { id } = await params;
    const { approvalStatus, reason } = await req.json();

    const donation = await prisma.donation.findUnique({
      where: { id },
      include: { receipt: true },
    });

    if (!donation?.receipt) {
      return NextResponse.json({ success: false, error: "Receipt not found." }, { status: 404 });
    }

    const updated = await prisma.donationReceipt.update({
      where: { id: donation.receipt.id },
      data: {
        approvalStatus,
        approvedById: session.userId,
      },
    });

    await recordAuditLog({
      actorUserId: session.userId,
      action: "RECEIPT_STATUS_UPDATED",
      targetEntity: "donation_receipts",
      targetId: updated.id,
      clientIp: req.headers.get("x-forwarded-for") || "127.0.0.1",
      sanitizedDiff: {
        receiptNumber: updated.receiptNumber,
        previousStatus: donation.receipt.approvalStatus,
        newStatus: approvalStatus,
        reason: reason || null,
      },
    });

    return NextResponse.json(
      sanitizeBigInt({
        success: true,
        receipt: updated,
      })
    );
  } catch (err: unknown) {
    const error = err as Error;
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
