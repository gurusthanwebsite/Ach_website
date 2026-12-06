import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/session";
import { sanitizeBigInt } from "@/lib/bigint";
import { recordAuditLog } from "@/lib/audit";
import { rupeesToPaisa, paisaToRupees, generateReceiptNumber } from "@/lib/financial";
import { Prisma, SettlementStatus } from "@prisma/client";
import crypto from "crypto";

/**
 * GET /api/admin/donations
 * Retrieves all donations with search, filters, pagination, and aggregate financial metrics.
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
      return NextResponse.json({ success: false, error: "Requires ADMIN or LEAD role." }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search")?.trim() || "";
    const purpose = searchParams.get("purpose")?.trim() || "";
    const status = searchParams.get("status") as SettlementStatus | undefined;
    const referralCode = searchParams.get("referralCode")?.trim() || "";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "50", 10)));
    const skip = (page - 1) * limit;

    const where: Prisma.DonationWhereInput = {};

    if (purpose) where.purpose = purpose;
    if (status) where.settlementStatus = status;
    if (referralCode) where.referralCode = { code: referralCode.toUpperCase() };

    if (search) {
      where.OR = [
        { donor: { legalName: { contains: search, mode: "insensitive" } } },
        { donor: { contactPhone: { contains: search } } },
        { donor: { contactEmail: { contains: search, mode: "insensitive" } } },
        { receipt: { receiptNumber: { contains: search, mode: "insensitive" } } },
      ];
    }

    const [total, donations, allDonationsAggregate, purposeGroups] = await Promise.all([
      prisma.donation.count({ where }),
      prisma.donation.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        include: {
          donor: {
            select: {
              id: true,
              legalName: true,
              contactPhone: true,
              contactEmail: true,
              city: true,
              stateCode: true,
              country: true,
              supporterId: true,
            },
          },
          referralCode: {
            select: {
              code: true,
              leaderNode: {
                select: {
                  leadershipLevel: true,
                  supporter: { select: { displayName: true } },
                },
              },
            },
          },
          receipt: {
            select: {
              id: true,
              receiptNumber: true,
              approvalStatus: true,
              issuedAt: true,
            },
          },
          transactions: {
            select: {
              id: true,
              amountPaisa: true,
              gatewayName: true,
              gatewayPaymentId: true,
              status: true,
              settledAt: true,
              refunds: {
                select: { id: true, amountPaisa: true, status: true, reason: true },
              },
            },
          },
        },
      }),

      // Aggregate Total Amount & Counts
      prisma.donation.aggregate({
        where: { settlementStatus: { in: ["SETTLED", "PARTIALLY_REFUNDED"] } },
        _sum: { amountPaisa: true },
        _count: { id: true },
      }),

      // Group by Purpose
      prisma.donation.groupBy({
        by: ["purpose"],
        where: { settlementStatus: { in: ["SETTLED", "PARTIALLY_REFUNDED"] } },
        _sum: { amountPaisa: true },
        _count: { id: true },
      }),
    ]);

    // Calculate time velocities (Today, This Month)
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [todayAgg, monthAgg] = await Promise.all([
      prisma.donation.aggregate({
        where: {
          settlementStatus: { in: ["SETTLED", "PARTIALLY_REFUNDED"] },
          createdAt: { gte: startOfToday },
        },
        _sum: { amountPaisa: true },
        _count: { id: true },
      }),
      prisma.donation.aggregate({
        where: {
          settlementStatus: { in: ["SETTLED", "PARTIALLY_REFUNDED"] },
          createdAt: { gte: startOfMonth },
        },
        _sum: { amountPaisa: true },
        _count: { id: true },
      }),
    ]);

    const totalPaise = allDonationsAggregate._sum.amountPaisa || BigInt(0);
    const todayPaise = todayAgg._sum.amountPaisa || BigInt(0);
    const monthPaise = monthAgg._sum.amountPaisa || BigInt(0);

    return NextResponse.json(
      sanitizeBigInt({
        success: true,
        metrics: {
          totalAmountRupees: paisaToRupees(totalPaise),
          totalDonationsCount: allDonationsAggregate._count.id || 0,
          todayAmountRupees: paisaToRupees(todayPaise),
          todayDonationsCount: todayAgg._count.id || 0,
          monthAmountRupees: paisaToRupees(monthPaise),
          monthDonationsCount: monthAgg._count.id || 0,
          purposeBreakdown: purposeGroups.map((pg) => ({
            purpose: pg.purpose,
            count: pg._count.id,
            totalRupees: paisaToRupees(pg._sum.amountPaisa || BigInt(0)),
          })),
        },
        stats: {
          totalAmountRupees: paisaToRupees(totalPaise),
          totalAmountPaisa: Number(totalPaise),
          totalDonationsCount: allDonationsAggregate._count.id || 0,
          todayAmountRupees: paisaToRupees(todayPaise),
          todayAmountPaisa: Number(todayPaise),
          todayDonationsCount: todayAgg._count.id || 0,
          monthAmountRupees: paisaToRupees(monthPaise),
          monthAmountPaisa: Number(monthPaise),
          monthDonationsCount: monthAgg._count.id || 0,
          purposeBreakdown: purposeGroups.map((pg) => ({
            purpose: pg.purpose,
            count: pg._count.id,
            totalRupees: paisaToRupees(pg._sum.amountPaisa || BigInt(0)),
            totalPaisa: Number(pg._sum.amountPaisa || BigInt(0)),
          })),
        },
        donations: donations.map((d) => {
          let refundedPaise = BigInt(0);
          if (d.transactions) {
            for (const tx of d.transactions) {
              if (tx.refunds) {
                for (const ref of tx.refunds) {
                  refundedPaise += ref.amountPaisa;
                }
              }
            }
          }

          return {
            ...d,
            amountRupees: paisaToRupees(d.amountPaisa),
            donorName: d.donor?.legalName || "Anonymous Devotee",
            contactPhone: d.donor?.contactPhone || "",
            contactEmail: d.donor?.contactEmail || null,
            receiptNumber: d.receipt?.receiptNumber || "PENDING",
            paymentMethod: d.transactions?.[0]?.gatewayName?.replace(/^OFFLINE_/, "") || "UPI",
            referralCodeString: d.referralCode?.code || null,
            totalRefundedPaisa: Number(refundedPaise),
            totalRefundedRupees: paisaToRupees(refundedPaise),
          };
        }),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      })
    );
  } catch (err: unknown) {
    const error = err as Error;
    console.error("[ADMIN-DONATIONS-GET-ERROR]", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

/**
 * POST /api/admin/donations
 * Administrative manual recording of offline donations (Cash, Bank Transfer, Cheque, UPI).
 */
export async function POST(req: NextRequest) {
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
    if (!roles.includes("ADMIN")) {
      return NextResponse.json({ success: false, error: "Only administrators can record offline donations." }, { status: 403 });
    }

    const body = await req.json();
    const {
      amount,
      amountRupees,
      purpose = "ANNADANAM",
      legalName,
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
      paymentMethod = "OFFLINE_CASH",
      referenceNumber, // Cheque #, UTR, Bank Ref
      externalReference,
      referralCode,
      notes,
    } = body;

    const actualAmount = amount !== undefined ? amount : amountRupees;
    const actualPhone = contactPhone || phone;
    const actualEmail = contactEmail || email;
    const actualStreet = addressStreet || addressLine1;
    const actualState = stateCode || stateProvince;
    const actualRef = referenceNumber || externalReference;

    const parsedAmount = parseFloat(actualAmount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      return NextResponse.json({ success: false, error: "Invalid donation amount." }, { status: 400 });
    }
    if (!legalName?.trim()) {
      return NextResponse.json({ success: false, error: "Donor legal name is required." }, { status: 400 });
    }
    if (!actualPhone?.trim()) {
      return NextResponse.json({ success: false, error: "Contact phone number is required." }, { status: 400 });
    }

    // Resolve or create Donor
    let donor = await prisma.donor.findFirst({
      where: { contactPhone: actualPhone.trim() },
    });

    if (donor) {
      donor = await prisma.donor.update({
        where: { id: donor.id },
        data: {
          legalName: legalName.trim(),
          contactEmail: contactEmail?.trim() || donor.contactEmail,
          city: city?.trim() || donor.city,
          stateCode: stateCode?.trim() || donor.stateCode,
        },
      });
    } else {
      donor = await prisma.donor.create({
        data: {
          donorType: "INDIVIDUAL",
          legalName: legalName.trim(),
          contactPhone: contactPhone.trim(),
          contactEmail: contactEmail?.trim() || null,
          addressStreet: addressStreet?.trim() || null,
          city: city?.trim() || null,
          stateCode: stateCode?.trim() || null,
          country,
        },
      });
    }

    // Resolve referral code
    let referralRecord = null;
    if (referralCode && referralCode.trim()) {
      referralRecord = await prisma.donationReferralCode.findUnique({
        where: { code: referralCode.trim().toUpperCase(), isActive: true },
      });
    }

    const amountPaisa = rupeesToPaisa(parsedAmount);
    const now = new Date();
    const receiptNumber = generateReceiptNumber();
    const idempotencyKey = crypto.randomUUID();

    const created = await prisma.$transaction(async (tx) => {
      const donation = await tx.donation.create({
        data: {
          donorId: donor.id,
          referralCodeId: referralRecord?.id || null,
          amountPaisa,
          currency: "INR",
          purpose,
          settlementStatus: "SETTLED",
          createdAt: now,
        },
      });

      const transaction = await tx.paymentTransaction.create({
        data: {
          donationId: donation.id,
          transactionType: "CHARGE",
          amountPaisa,
          currency: "INR",
          gatewayName: paymentMethod,
          idempotencyKey,
          gatewayPaymentId: referenceNumber?.trim() || `offline_${crypto.randomBytes(6).toString("hex")}`,
          status: "SUCCESS",
          settledAt: now,
          createdAt: now,
        },
      });

      const receipt = await tx.donationReceipt.create({
        data: {
          donationId: donation.id,
          receiptNumber,
          is80gCompliant: false,
          approvalStatus: "ISSUED",
          approvedById: session.userId,
          storagePath: `/receipts/${receiptNumber}.pdf`,
          issuedAt: now,
          createdAt: now,
        },
      });

      return { donation, transaction, receipt };
    });

    await recordAuditLog({
      actorUserId: session.userId,
      action: "OFFLINE_DONATION_RECORDED",
      targetEntity: "donations",
      targetId: created.donation.id,
      clientIp: req.headers.get("x-forwarded-for") || "127.0.0.1",
      sanitizedDiff: {
        donationId: created.donation.id,
        donorName: donor.legalName,
        donorPhone: donor.contactPhone,
        amountRupees: parsedAmount,
        purpose,
        paymentMethod,
        referenceNumber: referenceNumber || null,
        receiptNumber,
        notes: notes || null,
      },
    });

    return NextResponse.json(
      sanitizeBigInt({
        success: true,
        message: `Offline donation of ₹${parsedAmount.toLocaleString("en-IN")} recorded successfully.`,
        donation: {
          ...created.donation,
          amountRupees: parsedAmount,
          receiptNumber: created.receipt.receiptNumber,
        },
      }),
      { status: 201 }
    );
  } catch (err: unknown) {
    const error = err as Error;
    console.error("[ADMIN-DONATION-POST-OFFLINE-ERROR]", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
