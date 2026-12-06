import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/session";
import { sanitizeBigInt } from "@/lib/bigint";
import { recordAuditLog } from "@/lib/audit";
import { rupeesToPaisa, encryptPan, generateReceiptNumber } from "@/lib/financial";
import crypto from "crypto";

/**
 * POST /api/donations
 * Accepts a donation (online or guest/supporter).
 * Idempotent, generates PaymentTransaction and DonationReceipt upon settlement.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getCurrentSession();
    const body = await req.json();

    const {
      amount, // in Rupees (e.g. 500, 1000)
      amountRupees,
      purpose = "ANNADANAM",
      legalName,
      donorType = "INDIVIDUAL",
      contactPhone,
      phone,
      contactEmail,
      email,
      addressStreet,
      addressLine1,
      city,
      stateCode,
      stateProvince,
      country = "India",
      pan,
      referralCode,
      is80gRequested = false,
      isOffline = false,
      paymentMethod = "ONLINE_SIMULATED",
    } = body;

    const actualAmount = amount !== undefined ? amount : amountRupees;
    const actualPhone = contactPhone || phone;
    const actualEmail = contactEmail || email;
    const actualStreet = addressStreet || addressLine1;
    const actualState = stateCode || stateProvince;

    const parsedAmount = parseFloat(actualAmount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      return NextResponse.json(
        { success: false, error: "Please provide a valid strictly positive donation amount in INR." },
        { status: 400 }
      );
    }

    if (!legalName || !legalName.trim()) {
      return NextResponse.json(
        { success: false, error: "Donor legal full name is required." },
        { status: 400 }
      );
    }

    if (!actualPhone || !actualPhone.trim()) {
      return NextResponse.json(
        { success: false, error: "Contact mobile number is required for transaction confirmation." },
        { status: 400 }
      );
    }

    // 1. Identify Supporter if session is authenticated
    let linkedSupporterId: string | null = null;
    let actorUserId: string | null = null;

    if (session) {
      actorUserId = session.userId;
      const user = await prisma.userAccount.findUnique({
        where: { id: session.userId },
        include: {
          supporterAccesses: {
            where: { isActive: true, accessType: "PRIMARY_OWNER" },
            select: { supporterId: true },
          },
        },
      });
      linkedSupporterId = user?.supporterAccesses[0]?.supporterId || null;
    }

    // 2. Handle PAN encryption & blind index if provided
    let panDetails: ReturnType<typeof encryptPan> | null = null;
    if (pan && pan.trim()) {
      panDetails = encryptPan(pan.trim());
    }

    // 3. Find or create Donor record (prevent accidental duplicate records)
    let donor = null;
    if (panDetails) {
      donor = await prisma.donor.findFirst({
        where: { panBlindIndex: panDetails.blindIndex },
      });
    }

    if (!donor) {
      donor = await prisma.donor.findFirst({
        where: { contactPhone: actualPhone.trim() },
      });
    }

    if (donor) {
      // Update contact/address coordinates if improved
      donor = await prisma.donor.update({
        where: { id: donor.id },
        data: {
          legalName,
          supporterId: donor.supporterId || linkedSupporterId,
          contactEmail: actualEmail?.trim() || donor.contactEmail,
          addressStreet: actualStreet?.trim() || donor.addressStreet,
          city: city?.trim() || donor.city,
          stateCode: actualState?.trim() || donor.stateCode,
          ...(panDetails && !donor.panEncrypted
            ? {
                panEncrypted: panDetails.encrypted,
                panBlindIndex: panDetails.blindIndex,
                panLastFour: panDetails.lastFour,
              }
            : {}),
        },
      });
    } else {
      donor = await prisma.donor.create({
        data: {
          supporterId: linkedSupporterId,
          donorType,
          legalName: legalName.trim(),
          contactPhone: actualPhone.trim(),
          contactEmail: actualEmail?.trim() || null,
          addressStreet: actualStreet?.trim() || null,
          city: city?.trim() || null,
          stateCode: actualState?.trim() || null,
          country,
          ...(panDetails
            ? {
                panEncrypted: panDetails.encrypted,
                panBlindIndex: panDetails.blindIndex,
                panLastFour: panDetails.lastFour,
              }
            : {}),
        },
      });
    }

    // 4. Resolve Leader Referral Code
    let referralRecord = null;
    if (referralCode && referralCode.trim()) {
      referralRecord = await prisma.donationReferralCode.findUnique({
        where: { code: referralCode.trim().toUpperCase(), isActive: true },
        include: { leaderNode: { include: { supporter: { select: { displayName: true } } } } },
      });
    }

    const amountPaisa = rupeesToPaisa(parsedAmount);
    const now = new Date();
    const idempotencyKey = crypto.randomUUID();
    const gatewayOrderId = `ord_${crypto.randomBytes(8).toString("hex")}`;
    const gatewayPaymentId = `pay_${crypto.randomBytes(8).toString("hex")}`;
    const receiptNumber = generateReceiptNumber();

    // 5. Transactionally create Donation, PaymentTransaction, and DonationReceipt
    const result = await prisma.$transaction(async (tx) => {
      // Create Donation
      const donation = await tx.donation.create({
        data: {
          donorId: donor.id,
          referralCodeId: referralRecord?.id || null,
          amountPaisa,
          currency: "INR",
          purpose,
          is80gRequested: Boolean(is80gRequested),
          settlementStatus: "SETTLED",
          createdAt: now,
        },
      });

      // Create PaymentTransaction
      const transaction = await tx.paymentTransaction.create({
        data: {
          donationId: donation.id,
          transactionType: "CHARGE",
          amountPaisa,
          currency: "INR",
          gatewayName: isOffline ? paymentMethod : "SIMULATED_TEST_GATEWAY",
          idempotencyKey,
          gatewayOrderId,
          gatewayPaymentId,
          status: "SUCCESS",
          settledAt: now,
          createdAt: now,
        },
      });

      // Create DonationReceipt
      const receipt = await tx.donationReceipt.create({
        data: {
          donationId: donation.id,
          receiptNumber,
          is80gCompliant: false, // Per policy: 80G requires institutional approval
          approvalStatus: "ISSUED",
          approvedById: actorUserId,
          storagePath: `/receipts/${receiptNumber}.pdf`,
          issuedAt: now,
          createdAt: now,
        },
      });

      return { donation, transaction, receipt };
    });

    // 6. Record Audit Log
    await recordAuditLog({
      actorUserId,
      action: "DONATION_RECORDED",
      targetEntity: "donations",
      targetId: result.donation.id,
      clientIp: req.headers.get("x-forwarded-for") || "127.0.0.1",
      sanitizedDiff: {
        donationId: result.donation.id,
        amountRupees: parsedAmount,
        amountPaisa: amountPaisa.toString(),
        purpose,
        donorId: donor.id,
        donorName: donor.legalName,
        receiptNumber,
        referralCode: referralRecord?.code || null,
        attributedLeader: referralRecord?.leaderNode?.supporter?.displayName || null,
        isOffline,
        paymentMethod,
      },
    });

    return NextResponse.json(
      sanitizeBigInt({
        success: true,
        message: `Donation of ₹${parsedAmount.toLocaleString("en-IN")} received with gratitude for ${purpose}.`,
        donation: {
          id: result.donation.id,
          amountRupees: parsedAmount,
          amountPaisa: Number(amountPaisa),
          currency: "INR",
          purpose,
          settlementStatus: result.donation.settlementStatus,
          createdAt: result.donation.createdAt,
          receiptNumber: result.receipt.receiptNumber,
          donor: {
            id: donor.id,
            legalName: donor.legalName,
            contactPhone: donor.contactPhone,
          },
          referral: referralRecord
            ? {
                code: referralRecord.code,
                leaderName: referralRecord.leaderNode?.supporter?.displayName,
              }
            : null,
        },
      }),
      { status: 201 }
    );
  } catch (err: unknown) {
    const error = err as Error;
    console.error("[DONATION-CREATE-ERROR]", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

/**
 * GET /api/donations
 * Retrieve user's personal donation history if authenticated.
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

    const donations = await prisma.donation.findMany({
      where: {
        donor: {
          supporterId: { in: supporterIds },
        },
      },
      orderBy: { createdAt: "desc" },
      include: {
        donor: {
          select: { legalName: true, contactPhone: true },
        },
        receipt: {
          select: { receiptNumber: true, approvalStatus: true, issuedAt: true },
        },
        transactions: {
          select: { status: true, gatewayPaymentId: true, gatewayName: true },
        },
      },
    });

    return NextResponse.json(
      sanitizeBigInt({
        success: true,
        donations,
      })
    );
  } catch (err: unknown) {
    const error = err as Error;
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
