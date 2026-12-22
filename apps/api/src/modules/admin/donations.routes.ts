import type { FastifyInstance } from "fastify";
import crypto from "crypto";
import { prisma } from "../../lib/prisma";
import { getCurrentSession } from "../../lib/session";
import { sanitizeBigInt } from "../../lib/bigint";
import { recordAuditLog } from "../../lib/audit";
import { rupeesToPaisa, paisaToRupees, formatINR, issueNextFyReceiptNumber, getIndianFinancialYear } from "../../lib/financial";
import { createRazorpayRefund } from "../../lib/razorpay";
import { getClientIp } from "../../middleware/auth";
import { Prisma, SettlementStatus, ClaimStatus, ReceiptApprovalStatus } from "@prisma/client";

export async function adminDonationRoutes(app: FastifyInstance) {
  // GET /api/admin/donations
  app.get("/api/admin/donations", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required" });
      }

      const user = await prisma.userAccount.findUnique({
        where: { id: session.userId, isActive: true },
        include: { userRoles: true },
      });
      const roles = user?.userRoles.map((r) => r.roleId) || [];
      if (!roles.includes("ADMIN")) {
        return reply.code(403).send({ success: false, error: "Requires ADMIN role." });
      }

      const query = (request.query || {}) as Record<string, string | undefined>;
      const search = query.search?.trim() || "";
      const purpose = query.purpose?.trim() || "";
      const status = query.status as SettlementStatus | undefined;
      const referralCode = query.referralCode?.trim() || "";
      const fromDate = query.from?.trim();
      const toDate = query.to?.trim();
      const page = Math.max(1, parseInt(query.page || "1", 10));
      const limit = Math.min(100, Math.max(1, parseInt(query.limit || "50", 10)));
      const skip = (page - 1) * limit;

      const where: Prisma.DonationWhereInput = {};
      if (purpose) where.purpose = purpose;
      if (status) where.settlementStatus = status;
      if (referralCode) where.referralCode = { code: referralCode.toUpperCase() };
      if (fromDate || toDate) {
        where.createdAt = {
          ...(fromDate ? { gte: new Date(fromDate) } : {}),
          ...(toDate ? { lte: new Date(`${toDate}T23:59:59.999Z`) } : {}),
        };
      }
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
                panLastFour: true,
                supporterId: true,
              },
            },
            referralCode: {
              select: {
                code: true,
                leaderNode: { select: { leadershipLevel: true, supporter: { select: { displayName: true } } } },
              },
            },
            receipt: { select: { id: true, receiptNumber: true, approvalStatus: true, issuedAt: true } },
            transactions: {
              select: {
                id: true,
                amountPaisa: true,
                gatewayName: true,
                gatewayPaymentId: true,
                status: true,
                settledAt: true,
                refunds: { select: { id: true, amountPaisa: true, status: true, reason: true } },
              },
            },
          },
        }),
        prisma.donation.aggregate({
          where: { settlementStatus: { in: ["SETTLED", "PARTIALLY_REFUNDED"] } },
          _sum: { amountPaisa: true },
          _count: { id: true },
        }),
        prisma.donation.groupBy({
          by: ["purpose"],
          where: { settlementStatus: { in: ["SETTLED", "PARTIALLY_REFUNDED"] } },
          _sum: { amountPaisa: true },
          _count: { id: true },
        }),
      ]);

      const now = new Date();
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

      const [todayAgg, monthAgg] = await Promise.all([
        prisma.donation.aggregate({
          where: { settlementStatus: { in: ["SETTLED", "PARTIALLY_REFUNDED"] }, createdAt: { gte: startOfToday } },
          _sum: { amountPaisa: true },
          _count: { id: true },
        }),
        prisma.donation.aggregate({
          where: { settlementStatus: { in: ["SETTLED", "PARTIALLY_REFUNDED"] }, createdAt: { gte: startOfMonth } },
          _sum: { amountPaisa: true },
          _count: { id: true },
        }),
      ]);

      const totalPaise = allDonationsAggregate._sum.amountPaisa || BigInt(0);
      const todayPaise = todayAgg._sum.amountPaisa || BigInt(0);
      const monthPaise = monthAgg._sum.amountPaisa || BigInt(0);

      return reply.send(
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
                  for (const ref of tx.refunds) refundedPaise += ref.amountPaisa;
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
          pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
        })
      );
    } catch (err: unknown) {
      const error = err as Error;
      console.error("[ADMIN-DONATIONS-GET-ERROR]", error);
      return reply.code(500).send({ success: false, error: error.message });
    }
  });

  // POST /api/admin/donations
  app.post("/api/admin/donations", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required" });
      }

      const user = await prisma.userAccount.findUnique({
        where: { id: session.userId, isActive: true },
        include: { userRoles: true },
      });
      const roles = user?.userRoles.map((r) => r.roleId) || [];
      if (!roles.includes("ADMIN")) {
        return reply.code(403).send({ success: false, error: "Only administrators can record offline donations." });
      }

      const body = (request.body || {}) as Record<string, unknown>;
      const actualAmount = body.amount !== undefined ? body.amount : body.amountRupees;
      const actualPhone = (body.contactPhone || body.phone) as string | undefined;
      const actualEmail = (body.contactEmail || body.email) as string | undefined;
      const actualStreet = (body.addressStreet || body.addressLine1) as string | undefined;
      const actualState = (body.stateCode || body.stateProvince) as string | undefined;
      const actualRef = (body.referenceNumber || body.externalReference) as string | undefined;
      const legalName = body.legalName as string | undefined;
      const purpose = ((body.purpose as string) || "ANNADANAM").toString();
      const city = body.city as string | undefined;
      const country = ((body.country as string) || "India").toString();
      const paymentMethod = ((body.paymentMethod as string) || "OFFLINE_CASH").toString();
      const referralCode = body.referralCode as string | undefined;
      const notes = body.notes as string | undefined;

      const parsedAmount = parseFloat(String(actualAmount));
      if (isNaN(parsedAmount) || parsedAmount <= 0) {
        return reply.code(400).send({ success: false, error: "Invalid donation amount." });
      }
      if (!legalName?.trim()) {
        return reply.code(400).send({ success: false, error: "Donor legal name is required." });
      }
      if (!actualPhone?.trim()) {
        return reply.code(400).send({ success: false, error: "Contact phone number is required." });
      }

      let donor = await prisma.donor.findFirst({ where: { contactPhone: actualPhone.trim() } });

      if (donor) {
        donor = await prisma.donor.update({
          where: { id: donor.id },
          data: {
            legalName: legalName.trim(),
            contactEmail: actualEmail?.trim() || donor.contactEmail,
            city: city?.trim() || donor.city,
            stateCode: actualState?.trim() || donor.stateCode,
          },
        });
      } else {
        donor = await prisma.donor.create({
          data: {
            donorType: "INDIVIDUAL",
            legalName: legalName.trim(),
            contactPhone: actualPhone.trim(),
            contactEmail: actualEmail?.trim() || null,
            addressStreet: actualStreet?.trim() || null,
            city: city?.trim() || null,
            stateCode: actualState?.trim() || null,
            country,
          },
        });
      }

      let referralRecord = null;
      if (referralCode && referralCode.trim()) {
        referralRecord = await prisma.donationReferralCode.findUnique({
          where: { code: referralCode.trim().toUpperCase(), isActive: true },
        });
      }

      const amountPaisa = rupeesToPaisa(parsedAmount);
      const now = new Date();
      const idempotencyKey = crypto.randomUUID();
      const gatewayPaymentId = actualRef?.trim() || `offline_${crypto.randomBytes(6).toString("hex")}`;

      const created = await prisma.$transaction(async (tx) => {
        const receiptNumber = await issueNextFyReceiptNumber(tx, now);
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
            gatewayPaymentId,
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
            storagePath: `/api/donations/${donation.id}/receipt/pdf`,
            issuedAt: now,
            createdAt: now,
          },
        });

        await tx.ledgerEntry.create({
          data: {
            entryType: "DONATION",
            amountPaisa,
            currency: "INR",
            cause: purpose,
            donationId: donation.id,
            gatewayPaymentId,
            reference: receiptNumber,
            notes: `Offline contribution (${paymentMethod})${notes ? `: ${notes}` : ""}`,
            createdByUserId: session.userId,
          },
        });

        return { donation, transaction, receipt };
      });
      const receiptNumber = created.receipt.receiptNumber;

      await recordAuditLog({
        actorUserId: session.userId,
        action: "OFFLINE_DONATION_RECORDED",
        targetEntity: "donations",
        targetId: created.donation.id,
        clientIp: getClientIp(request),
        sanitizedDiff: {
          donationId: created.donation.id,
          donorName: donor.legalName,
          donorPhone: donor.contactPhone,
          amountRupees: parsedAmount,
          purpose,
          paymentMethod,
          referenceNumber: actualRef || null,
          receiptNumber,
          notes: notes || null,
        },
      });

      return reply.code(201).send(
        sanitizeBigInt({
          success: true,
          message: `Offline donation of ₹${parsedAmount.toLocaleString("en-IN")} recorded successfully.`,
          donation: {
            ...created.donation,
            amountRupees: parsedAmount,
            receiptNumber: created.receipt.receiptNumber,
          },
        })
      );
    } catch (err: unknown) {
      const error = err as Error;
      console.error("[ADMIN-DONATION-POST-OFFLINE-ERROR]", error);
      return reply.code(500).send({ success: false, error: error.message });
    }
  });

  // GET /api/admin/donations/:id/receipt (ADMIN-only)
  app.get("/api/admin/donations/:id/receipt", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required" });
      }
      const adminUser = await prisma.userAccount.findUnique({
        where: { id: session.userId, isActive: true },
        include: { userRoles: true },
      });
      if (!adminUser?.userRoles.some((r) => r.roleId === "ADMIN")) {
        return reply.code(403).send({ success: false, error: "Requires ADMIN role." });
      }

      const { id } = request.params as { id: string };

      const donation = await prisma.donation.findUnique({
        where: { id },
        include: {
          donor: true,
          receipt: true,
          transactions: { where: { status: "SUCCESS" }, take: 1 },
          referralCode: {
            include: { leaderNode: { include: { supporter: { select: { displayName: true } } } } },
          },
        },
      });

      if (!donation || !donation.receipt) {
        return reply.code(404).send({ success: false, error: "Receipt not found for this donation." });
      }

      const amountRupees = paisaToRupees(donation.amountPaisa);

      return reply.send(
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
      return reply.code(500).send({ success: false, error: error.message });
    }
  });

  // PATCH /api/admin/donations/:id/receipt
  app.patch("/api/admin/donations/:id/receipt", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required" });
      }

      const user = await prisma.userAccount.findUnique({
        where: { id: session.userId },
        include: { userRoles: true },
      });
      const roles = user?.userRoles.map((r) => r.roleId) || [];
      if (!roles.includes("ADMIN")) {
        return reply.code(403).send({ success: false, error: "Requires administrator role." });
      }

      const { id } = request.params as { id: string };
      const body = (request.body || {}) as Record<string, unknown>;
      const approvalStatus = body.approvalStatus as ReceiptApprovalStatus;
      const reason = body.reason as string | undefined;

      const donation = await prisma.donation.findUnique({ where: { id }, include: { receipt: true } });

      if (!donation?.receipt) {
        return reply.code(404).send({ success: false, error: "Receipt not found." });
      }

      const updated = await prisma.donationReceipt.update({
        where: { id: donation.receipt.id },
        data: { approvalStatus, approvedById: session.userId },
      });

      await recordAuditLog({
        actorUserId: session.userId,
        action: "RECEIPT_STATUS_UPDATED",
        targetEntity: "donation_receipts",
        targetId: updated.id,
        clientIp: getClientIp(request),
        sanitizedDiff: {
          receiptNumber: updated.receiptNumber,
          previousStatus: donation.receipt.approvalStatus,
          newStatus: approvalStatus,
          reason: reason || null,
        },
      });

      return reply.send(sanitizeBigInt({ success: true, receipt: updated }));
    } catch (err: unknown) {
      const error = err as Error;
      return reply.code(500).send({ success: false, error: error.message });
    }
  });

  // POST /api/admin/donations/:id/refund
  app.post("/api/admin/donations/:id/refund", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required" });
      }

      const user = await prisma.userAccount.findUnique({
        where: { id: session.userId },
        include: { userRoles: true },
      });
      const roles = user?.userRoles.map((r) => r.roleId) || [];
      if (!roles.includes("ADMIN")) {
        return reply.code(403).send({ success: false, error: "Only administrators can issue financial refunds." });
      }

      const { id } = request.params as { id: string };
      const body = (request.body || {}) as Record<string, unknown>;
      const amount = body.amount;
      const reason = body.reason as string | undefined;

      const parsedRefundAmount = parseFloat(String(amount));
      if (isNaN(parsedRefundAmount) || parsedRefundAmount <= 0) {
        return reply.code(400).send({ success: false, error: "Refund amount must be strictly positive." });
      }
      if (!reason || !reason.trim()) {
        return reply.code(400).send({ success: false, error: "A detailed refund justification is required." });
      }

      const donation = await prisma.donation.findUnique({
        where: { id },
        include: {
          donor: { select: { legalName: true } },
          transactions: { where: { status: "SUCCESS" }, take: 1 },
        },
      });

      if (!donation) {
        return reply.code(404).send({ success: false, error: "Donation record not found." });
      }

      const parentTx = donation.transactions[0];
      if (!parentTx) {
        return reply.code(400).send({
          success: false,
          error: "Cannot issue refund: no successful settlement transaction exists for this donation.",
        });
      }

      const refundPaisa = rupeesToPaisa(parsedRefundAmount);
      const now = new Date();
      let gatewayRefundId = `ref_${crypto.randomBytes(8).toString("hex")}`;

      const result = await prisma.$transaction(async (tx) => {
        // Lock the parent payment_transaction row to prevent concurrent over-refund races
        await tx.$executeRaw`SELECT id FROM payment_transactions WHERE id = ${parentTx.id}::uuid FOR UPDATE`;

        const existingRefunds = await tx.paymentRefund.findMany({
          where: { paymentTransactionId: parentTx.id, status: { in: ["PENDING", "PROCESSED"] } },
          select: { amountPaisa: true },
        });
        const alreadyRefundedPaisa = existingRefunds.reduce((acc, r) => acc + r.amountPaisa, BigInt(0));
        const remainingPaisa = parentTx.amountPaisa - alreadyRefundedPaisa;

        if (refundPaisa > remainingPaisa) {
          throw new Error(
            `REFUND_LIMIT_EXCEEDED:Requested refund (${paisaToRupees(refundPaisa)} INR) exceeds remaining refundable balance (${paisaToRupees(remainingPaisa)} INR).`
          );
        }

        if (parentTx.gatewayName === "RAZORPAY" && parentTx.gatewayPaymentId) {
          const rzpRefund = await createRazorpayRefund({
            paymentId: parentTx.gatewayPaymentId,
            amountPaisa: Number(refundPaisa),
            notes: { donationId: id, reason: reason.trim().slice(0, 120) },
          });
          gatewayRefundId = rzpRefund.id;
        }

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

        await tx.ledgerEntry.create({
          data: {
            entryType: "REFUND",
            amountPaisa: refundPaisa,
            currency: "INR",
            cause: donation.purpose,
            donationId: id,
            refundId: refund.id,
            gatewayPaymentId: parentTx.gatewayPaymentId,
            reference: gatewayRefundId,
            notes: `Refund: ${reason.trim()}`,
            createdByUserId: session.userId,
          },
        });

        const totalRefundedPaisa = alreadyRefundedPaisa + refundPaisa;
        const isFullRefund = totalRefundedPaisa >= parentTx.amountPaisa;

        const updatedDonation = await tx.donation.update({
          where: { id },
          data: { settlementStatus: isFullRefund ? "REFUNDED" : "PARTIALLY_REFUNDED" },
        });

        return { refund, updatedDonation, totalRefundedPaisa, isFullRefund };
      });

      await recordAuditLog({
        actorUserId: session.userId,
        action: "DONATION_REFUNDED",
        targetEntity: "payment_refunds",
        targetId: result.refund.id,
        clientIp: getClientIp(request),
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

      return reply.send(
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
      if (
        error.message.startsWith("REFUND_LIMIT_EXCEEDED:") ||
        error.message.includes("Cumulative refund amount") ||
        error.message.includes("exceeds original transaction amount")
      ) {
        return reply.code(400).send({
          success: false,
          error: error.message.startsWith("REFUND_LIMIT_EXCEEDED:")
            ? error.message.replace("REFUND_LIMIT_EXCEEDED:", "")
            : "Refund limit exceeded: The requested amount exceeds the remaining refundable balance on this transaction.",
        });
      }
      return reply.code(500).send({ success: false, error: error.message });
    }
  });

  // PATCH /api/admin/donations/claims/:id
  app.patch("/api/admin/donations/claims/:id", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required" });
      }

      const user = await prisma.userAccount.findUnique({
        where: { id: session.userId },
        include: { userRoles: true },
      });
      const roles = user?.userRoles.map((r) => r.roleId) || [];
      if (!roles.includes("ADMIN")) {
        return reply.code(403).send({ success: false, error: "Requires administrator privileges." });
      }

      const { id } = request.params as { id: string };
      const body = (request.body || {}) as Record<string, unknown>;
      const status = body.status as string;
      const rejectionReason = body.rejectionReason as string | undefined;

      if (!["APPROVED", "REJECTED"].includes(status)) {
        return reply.code(400).send({ success: false, error: "Status must be either APPROVED or REJECTED." });
      }

      const claim = await prisma.donorClaimRequest.findUnique({
        where: { id },
        include: { donor: true, supporter: { select: { displayName: true } } },
      });

      if (!claim) {
        return reply.code(404).send({ success: false, error: "Claim request not found." });
      }

      if (claim.status === "APPROVED" || claim.status === "REJECTED") {
        return reply.code(400).send({ success: false, error: `Claim is already in terminal state ${claim.status}.` });
      }

      const now = new Date();
      const result = await prisma.$transaction(async (tx) => {
        const updatedClaim = await tx.donorClaimRequest.update({
          where: { id },
          data: {
            status: status as ClaimStatus,
            reviewedByUserId: session.userId,
            reviewedAt: now,
            rejectionReason: status === "REJECTED" ? rejectionReason || "Rejected by finance review." : null,
          },
        });

        if (status === "APPROVED") {
          await tx.donor.update({
            where: { id: claim.donorId },
            data: { supporterId: claim.supporterId },
          });
        }

        return updatedClaim;
      });

      await recordAuditLog({
        actorUserId: session.userId,
        action: status === "APPROVED" ? "DONOR_CLAIM_APPROVED" : "DONOR_CLAIM_REJECTED",
        targetEntity: "donor_claim_requests",
        targetId: id,
        clientIp: getClientIp(request),
        sanitizedDiff: {
          claimId: id,
          donorId: claim.donorId,
          supporterId: claim.supporterId,
          supporterName: claim.supporter.displayName,
          status,
          rejectionReason: status === "REJECTED" ? rejectionReason : null,
        },
      });

      return reply.send(
        sanitizeBigInt({
          success: true,
          message: `Claim request ${status.toLowerCase()} successfully.`,
          claim: result,
        })
      );
    } catch (err: unknown) {
      const error = err as Error;
      console.error("[CLAIM-REVIEW-ERROR]", error);
      return reply.code(500).send({ success: false, error: error.message });
    }
  });

  // GET /api/admin/referrals
  app.get("/api/admin/referrals", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required" });
      }

      const referralCodes = await prisma.donationReferralCode.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          leaderNode: {
            select: {
              id: true,
              leadershipLevel: true,
              status: true,
              supporter: { select: { id: true, displayName: true, contactPhoneE164: true } },
            },
          },
          donations: {
            where: { settlementStatus: { in: ["SETTLED", "PARTIALLY_REFUNDED"] } },
            select: { amountPaisa: true },
          },
          _count: {
            select: { donations: { where: { settlementStatus: { in: ["SETTLED", "PARTIALLY_REFUNDED"] } } } },
          },
        },
      });

      const formatted = referralCodes.map((rc) => {
        const totalPaise = rc.donations.reduce((acc, d) => acc + d.amountPaisa, BigInt(0));
        return {
          id: rc.id,
          code: rc.code,
          campaignId: rc.campaignId,
          description: rc.description,
          isActive: rc.isActive,
          createdAt: rc.createdAt,
          leader: rc.leaderNode
            ? {
                id: rc.leaderNode.id,
                level: rc.leaderNode.leadershipLevel,
                name: rc.leaderNode.supporter.displayName,
                phone: rc.leaderNode.supporter.contactPhoneE164,
              }
            : null,
          stats: {
            donationsCount: rc._count.donations,
            totalAmountRupees: paisaToRupees(totalPaise),
          },
        };
      });

      return reply.send(sanitizeBigInt({ success: true, referrals: formatted, referralCodes: formatted }));
    } catch (err: unknown) {
      const error = err as Error;
      console.error("[REFERRALS-GET-ERROR]", error);
      return reply.code(500).send({ success: false, error: error.message });
    }
  });

  // POST /api/admin/referrals
  app.post("/api/admin/referrals", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required" });
      }

      const user = await prisma.userAccount.findUnique({
        where: { id: session.userId, isActive: true },
        include: { userRoles: true },
      });
      const roles = user?.userRoles.map((r) => r.roleId) || [];
      if (!roles.includes("ADMIN")) {
        return reply.code(403).send({ success: false, error: "Requires ADMIN role." });
      }

      const body = (request.body || {}) as Record<string, unknown>;
      const code = body.code as string | undefined;
      const leaderNodeId = body.leaderNodeId as string | undefined;
      const campaignId = body.campaignId as string | undefined;
      const description = body.description as string | undefined;

      if (!code || !code.trim()) {
        return reply.code(400).send({ success: false, error: "Referral code string is required." });
      }

      const normalizedCode = code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");

      const existing = await prisma.donationReferralCode.findUnique({ where: { code: normalizedCode } });
      if (existing) {
        return reply.code(409).send({
          success: false,
          error: `Referral code '${normalizedCode}' is already registered.`,
        });
      }

      if (leaderNodeId) {
        const leader = await prisma.leaderNetworkNode.findUnique({ where: { id: leaderNodeId } });
        if (!leader) {
          return reply.code(404).send({ success: false, error: "Leader node not found." });
        }
      }

      const created = await prisma.donationReferralCode.create({
        data: {
          code: normalizedCode,
          leaderNodeId: leaderNodeId || null,
          campaignId: campaignId?.trim() || null,
          description: description?.trim() || null,
          isActive: true,
        },
        include: {
          leaderNode: { select: { leadershipLevel: true, supporter: { select: { displayName: true } } } },
        },
      });

      await recordAuditLog({
        actorUserId: session.userId,
        action: "DONATION_REFERRAL_CODE_CREATED",
        targetEntity: "donation_referral_codes",
        targetId: created.id,
        clientIp: getClientIp(request),
        sanitizedDiff: {
          referralCode: created.code,
          leaderNodeId,
          leaderName: created.leaderNode?.supporter?.displayName || null,
          description,
        },
      });

      return reply.code(201).send(
        sanitizeBigInt({
          success: true,
          message: `Referral code '${created.code}' created successfully.`,
          referral: created,
        })
      );
    } catch (err: unknown) {
      const error = err as Error;
      console.error("[REFERRALS-POST-ERROR]", error);
      return reply.code(500).send({ success: false, error: error.message });
    }
  });

  // PATCH /api/admin/referrals
  app.patch("/api/admin/referrals", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required" });
      }

      const body = (request.body || {}) as Record<string, unknown>;
      const id = body.id as string | undefined;
      const isActive = body.isActive;
      if (!id || isActive === undefined) {
        return reply.code(400).send({ success: false, error: "id and isActive are required." });
      }

      const updated = await prisma.donationReferralCode.update({
        where: { id },
        data: { isActive: Boolean(isActive) },
      });

      await recordAuditLog({
        actorUserId: session.userId,
        action: "DONATION_REFERRAL_CODE_STATUS_UPDATED",
        targetEntity: "donation_referral_codes",
        targetId: id,
        clientIp: getClientIp(request),
        sanitizedDiff: { code: updated.code, isActive: updated.isActive },
      });

      return reply.send(sanitizeBigInt({ success: true, referral: updated }));
    } catch (err: unknown) {
      const error = err as Error;
      return reply.code(500).send({ success: false, error: error.message });
    }
  });

  // GET /api/admin/ledger — Append-only Ledger, Cause Summary, Leader Report & Razorpay Reconciliation
  app.get("/api/admin/ledger", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required" });
      }
      const user = await prisma.userAccount.findUnique({
        where: { id: session.userId, isActive: true },
        include: { userRoles: true },
      });
      if (!user?.userRoles.some((r) => r.roleId === "ADMIN")) {
        return reply.code(403).send({ success: false, error: "Requires ADMIN role." });
      }

      const query = (request.query || {}) as Record<string, string | undefined>;
      const entryType = query.entryType?.trim();
      const cause = query.cause?.trim();
      const month = query.month?.trim(); // YYYY-MM
      const fy = query.fy?.trim(); // YYYY-YY

      const where: Prisma.LedgerEntryWhereInput = {};
      if (entryType && ["DONATION", "REFUND", "EXPENSE", "REVERSAL"].includes(entryType)) {
        where.entryType = entryType as "DONATION" | "REFUND" | "EXPENSE" | "REVERSAL";
      }
      if (cause) where.cause = cause;
      if (month && /^\d{4}-\d{2}$/.test(month)) {
        const [y, m] = month.split("-").map(Number);
        const start = new Date(Date.UTC(y, m - 1, 1));
        const end = new Date(Date.UTC(y, m, 0, 23, 59, 59, 999));
        where.createdAt = { gte: start, lte: end };
      } else if (fy && /^\d{4}-\d{2}$/.test(fy)) {
        const startYear = parseInt(fy.split("-")[0], 10);
        const start = new Date(Date.UTC(startYear, 3, 1)); // April 1
        const end = new Date(Date.UTC(startYear + 1, 2, 31, 23, 59, 59, 999)); // March 31
        where.createdAt = { gte: start, lte: end };
      }

      const [entries, allEntries, referralDonations, rzpSuccessAgg, rzpLedgerAgg] = await Promise.all([
        prisma.ledgerEntry.findMany({
          where,
          orderBy: { createdAt: "desc" },
          take: 500,
          include: { createdBy: { select: { id: true, email: true } } },
        }),
        prisma.ledgerEntry.findMany({
          where,
          select: { entryType: true, cause: true, amountPaisa: true },
        }),
        prisma.donation.findMany({
          where: {
            referralCodeId: { not: null },
            settlementStatus: { in: ["SETTLED", "PARTIALLY_REFUNDED"] },
          },
          select: {
            amountPaisa: true,
            referralCode: {
              select: {
                code: true,
                leaderNode: {
                  select: {
                    id: true,
                    leadershipLevel: true,
                    supporter: { select: { displayName: true } },
                  },
                },
              },
            },
          },
        }),
        prisma.paymentTransaction.aggregate({
          where: { gatewayName: "RAZORPAY", status: "SUCCESS" },
          _sum: { amountPaisa: true },
          _count: { id: true },
        }),
        prisma.ledgerEntry.aggregate({
          where: { entryType: "DONATION", gatewayPaymentId: { startsWith: "pay_" } },
          _sum: { amountPaisa: true },
          _count: { id: true },
        }),
      ]);

      // Cause-wise summary
      const causeMap = new Map<
        string,
        { cause: string; collectedPaisa: bigint; refundedPaisa: bigint; spentPaisa: bigint; reversalPaisa: bigint; balancePaisa: bigint }
      >();
      for (const e of allEntries) {
        const cur = causeMap.get(e.cause) || {
          cause: e.cause,
          collectedPaisa: BigInt(0),
          refundedPaisa: BigInt(0),
          spentPaisa: BigInt(0),
          reversalPaisa: BigInt(0),
          balancePaisa: BigInt(0),
        };
        if (e.entryType === "DONATION") cur.collectedPaisa += e.amountPaisa;
        else if (e.entryType === "REFUND") cur.refundedPaisa += e.amountPaisa;
        else if (e.entryType === "EXPENSE") cur.spentPaisa += e.amountPaisa;
        else if (e.entryType === "REVERSAL") cur.reversalPaisa += e.amountPaisa;
        cur.balancePaisa = cur.collectedPaisa - cur.refundedPaisa - cur.spentPaisa - cur.reversalPaisa;
        causeMap.set(e.cause, cur);
      }

      // Leader-wise collection summary
      const leaderMap = new Map<string, { code: string; leaderName: string; count: number; totalPaisa: bigint }>();
      for (const d of referralDonations) {
        if (!d.referralCode) continue;
        const key = d.referralCode.code;
        const cur = leaderMap.get(key) || {
          code: key,
          leaderName: d.referralCode.leaderNode?.supporter?.displayName || "Unassigned Leader",
          count: 0,
          totalPaisa: BigInt(0),
        };
        cur.count += 1;
        cur.totalPaisa += d.amountPaisa;
        leaderMap.set(key, cur);
      }

      const rzpGatewayTotalPaisa = rzpSuccessAgg._sum.amountPaisa || BigInt(0);
      const rzpLedgerTotalPaisa = rzpLedgerAgg._sum.amountPaisa || BigInt(0);
      const mismatchPaisa = rzpGatewayTotalPaisa - rzpLedgerTotalPaisa;

      return reply.send(
        sanitizeBigInt({
          success: true,
          currentFy: getIndianFinancialYear(),
          entries,
          causeSummary: Array.from(causeMap.values()),
          leaderCollectionReport: Array.from(leaderMap.values()),
          razorpayReconciliation: {
            gatewaySuccessCount: rzpSuccessAgg._count.id,
            gatewaySuccessTotalPaisa: rzpGatewayTotalPaisa.toString(),
            ledgerCount: rzpLedgerAgg._count.id,
            ledgerTotalPaisa: rzpLedgerTotalPaisa.toString(),
            mismatchPaisa: mismatchPaisa.toString(),
            mismatchFlag: mismatchPaisa !== BigInt(0),
          },
        })
      );
    } catch (err: unknown) {
      const error = err as Error;
      return reply.code(500).send({ success: false, error: error.message });
    }
  });

  // POST /api/admin/ledger/reversal — Append REVERSAL entry (never edits/deletes existing rows)
  app.post("/api/admin/ledger/reversal", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required" });
      }
      const user = await prisma.userAccount.findUnique({
        where: { id: session.userId, isActive: true },
        include: { userRoles: true },
      });
      if (!user?.userRoles.some((r) => r.roleId === "ADMIN")) {
        return reply.code(403).send({ success: false, error: "Requires ADMIN role." });
      }

      const body = (request.body || {}) as Record<string, unknown>;
      const targetEntryId = String(body.entryId || "").trim();
      const reason = String(body.reason || "").trim();
      if (!targetEntryId || !reason) {
        return reply.code(400).send({ success: false, error: "entryId and reason are required for a ledger reversal." });
      }

      const original = await prisma.ledgerEntry.findUnique({ where: { id: targetEntryId } });
      if (!original) {
        return reply.code(404).send({ success: false, error: "Target ledger entry not found." });
      }

      const existingReversal = await prisma.ledgerEntry.findFirst({
        where: { reversesEntryId: targetEntryId, entryType: "REVERSAL" },
      });
      if (existingReversal) {
        return reply.code(409).send({ success: false, error: "This ledger entry has already been reversed." });
      }

      const reversal = await prisma.ledgerEntry.create({
        data: {
          entryType: "REVERSAL",
          amountPaisa: original.amountPaisa,
          currency: original.currency,
          cause: original.cause,
          donationId: original.donationId,
          refundId: original.refundId,
          expenseId: original.expenseId,
          reversesEntryId: original.id,
          gatewayPaymentId: original.gatewayPaymentId,
          reference: `REV-${original.reference || original.id.slice(0, 8)}`,
          notes: `Reversal of ${original.id}: ${reason}`,
          createdByUserId: session.userId,
        },
      });

      await recordAuditLog({
        actorUserId: session.userId,
        action: "LEDGER_ENTRY_REVERSED",
        targetEntity: "ledger_entries",
        targetId: reversal.id,
        clientIp: getClientIp(request),
        sanitizedDiff: {
          reversedEntryId: original.id,
          amountPaisa: original.amountPaisa.toString(),
          cause: original.cause,
          reason,
        },
      });

      return reply.code(201).send(sanitizeBigInt({ success: true, reversal }));
    } catch (err: unknown) {
      const error = err as Error;
      return reply.code(500).send({ success: false, error: error.message });
    }
  });
}
