import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/session";
import { sanitizeBigInt } from "@/lib/bigint";
import { recordAuditLog } from "@/lib/audit";
import { rupeesToPaisa, paisaToRupees } from "@/lib/financial";
import crypto from "crypto";

/**
 * POST /api/admin/donations/[id]/refund
 * Initiates and processes a refund against a donation transaction.
 * Strictly constrained by the PostgreSQL trigger trg_validate_refund_limit
 * to guarantee cumulative refund amounts never exceed the original charge.
 */
export async function POST(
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
      return NextResponse.json({ success: false, error: "Only administrators can issue financial refunds." }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();
    const { amount, reason } = body;

    const parsedRefundAmount = parseFloat(amount);
    if (isNaN(parsedRefundAmount) || parsedRefundAmount <= 0) {
      return NextResponse.json({ success: false, error: "Refund amount must be strictly positive." }, { status: 400 });
    }

    if (!reason || !reason.trim()) {
      return NextResponse.json({ success: false, error: "A detailed refund justification is required." }, { status: 400 });
    }

    // 1. Fetch donation and successful charge transaction
    const donation = await prisma.donation.findUnique({
      where: { id },
      include: {
        donor: { select: { legalName: true } },
        transactions: {
          where: { status: "SUCCESS" },
          take: 1,
        },
      },
    });

    if (!donation) {
      return NextResponse.json({ success: false, error: "Donation record not found." }, { status: 404 });
    }

    const parentTx = donation.transactions[0];
    if (!parentTx) {
      return NextResponse.json(
        { success: false, error: "Cannot issue refund: no successful settlement transaction exists for this donation." },
        { status: 400 }
      );
    }

    const refundPaisa = rupeesToPaisa(parsedRefundAmount);
    const now = new Date();
    const gatewayRefundId = `ref_${crypto.randomBytes(8).toString("hex")}`;

    // 2. Perform atomic refund insertion and donation settlement status update
    // The PostgreSQL trigger trg_validate_refund_limit will enforce concurrency locking & limits
    const result = await prisma.$transaction(async (tx) => {
      // Create PaymentRefund row
      const refund = await tx.paymentRefund.create({
        data: {
          paymentTransactionId: parentTx.id,
          amountPaisa: refundPaisa,
          gatewayRefundId,
          reason: reason.trim(),
          status: "PROCESSED",
          approvedByUserId: session.userId,
          processedAt: now,
          createdAt: now,
        },
      });

      // Compute total cumulative processed refunds to update donation settlement status
      const allRefunds = await tx.paymentRefund.findMany({
        where: {
          paymentTransactionId: parentTx.id,
          status: { in: ["PENDING", "PROCESSED"] },
        },
        select: { amountPaisa: true },
      });

      const totalRefundedPaisa = allRefunds.reduce((acc, r) => acc + r.amountPaisa, BigInt(0));
      const isFullRefund = totalRefundedPaisa >= parentTx.amountPaisa;

      const updatedDonation = await tx.donation.update({
        where: { id },
        data: {
          settlementStatus: isFullRefund ? "REFUNDED" : "PARTIALLY_REFUNDED",
        },
      });

      return { refund, updatedDonation, totalRefundedPaisa, isFullRefund };
    });

    // 3. Record Audit Log
    await recordAuditLog({
      actorUserId: session.userId,
      action: "DONATION_REFUNDED",
      targetEntity: "payment_refunds",
      targetId: result.refund.id,
      clientIp: req.headers.get("x-forwarded-for") || "127.0.0.1",
      sanitizedDiff: {
        donationId: id,
        donorName: donation.donor.legalName,
        paymentTransactionId: parentTx.id,
        refundAmountRupees: parsedRefundAmount,
        refundPaisa: refundPaisa.toString(),
        totalRefundedRupees: paisaToRupees(result.totalRefundedPaisa),
        isFullRefund: result.isFullRefund,
        reason,
        gatewayRefundId,
      },
    });

    return NextResponse.json(
      sanitizeBigInt({
        success: true,
        message: `Successfully processed refund of ₹${parsedRefundAmount.toLocaleString("en-IN")}.`,
        refund: {
          id: result.refund.id,
          amountRupees: parsedRefundAmount,
          status: result.refund.status,
          settlementStatus: result.updatedDonation.settlementStatus,
          processedAt: result.refund.processedAt,
        },
      })
    );
  } catch (err: unknown) {
    const error = err as Error;
    console.error("[REFUND-CREATE-ERROR]", error);

    // Friendly parsing of PostgreSQL trigger ceiling message
    if (error.message.includes("Cumulative refund amount") || error.message.includes("exceeds original transaction amount")) {
      return NextResponse.json(
        { success: false, error: "Refund limit exceeded: The requested amount exceeds the remaining refundable balance on this transaction." },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
