import type { FastifyInstance } from "fastify";
import crypto from "crypto";
import { prisma } from "../../lib/prisma";
import { getCurrentSession } from "../../lib/session";
import { sanitizeBigInt } from "../../lib/bigint";
import { recordAuditLog } from "../../lib/audit";
import { rupeesToPaisa, encryptPan, hashPanBlindIndex, generateReceiptNumber } from "../../lib/financial";
import { getClientIp } from "../../middleware/auth";
import { DonorType } from "@prisma/client";

export async function donationRoutes(app: FastifyInstance) {
  // POST /api/donations
  app.post("/api/donations", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      const body = (request.body || {}) as Record<string, unknown>;

      const amount = body.amount;
      const amountRupees = body.amountRupees;
      const purpose = ((body.purpose as string) || "ANNADANAM").toString();
      const legalName = (body.legalName as string) || "";
      const donorType = ((body.donorType as string) || "INDIVIDUAL") as DonorType;
      const contactPhone = body.contactPhone as string | undefined;
      const phone = body.phone as string | undefined;
      const contactEmail = body.contactEmail as string | undefined;
      const email = body.email as string | undefined;
      const addressStreet = body.addressStreet as string | undefined;
      const addressLine1 = body.addressLine1 as string | undefined;
      const city = body.city as string | undefined;
      const stateCode = body.stateCode as string | undefined;
      const stateProvince = body.stateProvince as string | undefined;
      const country = (body.country as string) || "India";
      const pan = body.pan as string | undefined;
      const referralCode = body.referralCode as string | undefined;
      const is80gRequested = Boolean(body.is80gRequested);
      const isOffline = Boolean(body.isOffline);
      const paymentMethod = ((body.paymentMethod as string) || "ONLINE_SIMULATED").toString();

      const actualAmount = amount !== undefined ? amount : amountRupees;
      const actualPhone = contactPhone || phone;
      const actualEmail = contactEmail || email;
      const actualStreet = addressStreet || addressLine1;
      const actualState = stateCode || stateProvince;

      const parsedAmount = parseFloat(String(actualAmount));
      if (isNaN(parsedAmount) || parsedAmount <= 0) {
        return reply.code(400).send({
          success: false,
          error: "Please provide a valid strictly positive donation amount in INR.",
        });
      }

      if (!legalName.trim()) {
        return reply.code(400).send({ success: false, error: "Donor legal full name is required." });
      }

      if (!actualPhone || !actualPhone.trim()) {
        return reply.code(400).send({
          success: false,
          error: "Contact mobile number is required for transaction confirmation.",
        });
      }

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

      let panDetails: ReturnType<typeof encryptPan> | null = null;
      if (pan && pan.trim()) {
        panDetails = encryptPan(pan.trim());
      }

      let donor = null;
      if (panDetails) {
        donor = await prisma.donor.findFirst({ where: { panBlindIndex: panDetails.blindIndex } });
      }
      if (!donor) {
        donor = await prisma.donor.findFirst({ where: { contactPhone: actualPhone.trim() } });
      }

      if (donor) {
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

      let referralRecord = null;
      if (referralCode && referralCode.trim()) {
        referralRecord = await prisma.donationReferralCode.findUnique({
          where: { code: referralCode.trim().toUpperCase(), isActive: true },
          include: { leaderNode: { include: { supporter: { select: { id: true, displayName: true } } } } },
        });
      }

      const amountPaisa = rupeesToPaisa(parsedAmount);
      const now = new Date();
      const idempotencyKey = crypto.randomUUID();
      const gatewayOrderId = `ord_${crypto.randomBytes(8).toString("hex")}`;
      const gatewayPaymentId = `pay_${crypto.randomBytes(8).toString("hex")}`;
      const receiptNumber = generateReceiptNumber();

      const result = await prisma.$transaction(async (tx) => {
        const donation = await tx.donation.create({
          data: {
            donorId: donor.id,
            referralCodeId: referralRecord?.id || null,
            amountPaisa,
            currency: "INR",
            purpose,
            is80gRequested,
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
            gatewayName: isOffline ? paymentMethod : "SIMULATED_TEST_GATEWAY",
            idempotencyKey,
            gatewayOrderId,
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
            approvedById: actorUserId,
            storagePath: `/receipts/${receiptNumber}.pdf`,
            issuedAt: now,
            createdAt: now,
          },
        });

        return { donation, transaction, receipt };
      });

      await recordAuditLog({
        actorUserId,
        action: "DONATION_RECORDED",
        targetEntity: "donations",
        targetId: result.donation.id,
        clientIp: getClientIp(request),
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

      if (referralRecord?.leaderNode?.supporter?.id) {
        const leaderAcct = await prisma.accountSupporterAccess.findFirst({
          where: { supporterId: referralRecord.leaderNode.supporter.id, accessType: "PRIMARY_OWNER", isActive: true },
          select: { userAccountId: true },
        });
        if (leaderAcct) {
          await prisma.notification.create({
            data: {
              userId: leaderAcct.userAccountId,
              type: "DONATION",
              title: "New Referral Donation Received",
              body: `₹${parsedAmount.toLocaleString("en-IN")} offering (${purpose}) attributed to your referral code ${referralRecord.code}.`,
            },
          });
        }
      }

      return reply.code(201).send(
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
        })
      );
    } catch (err: unknown) {
      const error = err as Error;
      console.error("[DONATION-CREATE-ERROR]", error);
      return reply.code(500).send({ success: false, error: error.message });
    }
  });

  // GET /api/donations
  app.get("/api/donations", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required" });
      }

      const user = await prisma.userAccount.findUnique({
        where: { id: session.userId },
        include: { supporterAccesses: { where: { isActive: true }, select: { supporterId: true } } },
      });

      const supporterIds = user?.supporterAccesses.map((a) => a.supporterId) || [];

      const donations = await prisma.donation.findMany({
        where: { donor: { supporterId: { in: supporterIds } } },
        orderBy: { createdAt: "desc" },
        include: {
          donor: { select: { legalName: true, contactPhone: true } },
          receipt: { select: { receiptNumber: true, approvalStatus: true, issuedAt: true } },
          transactions: { select: { status: true, gatewayPaymentId: true, gatewayName: true } },
        },
      });

      return reply.send(sanitizeBigInt({ success: true, donations }));
    } catch (err: unknown) {
      const error = err as Error;
      return reply.code(500).send({ success: false, error: error.message });
    }
  });

  // POST /api/donations/claims
  app.post("/api/donations/claims", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required to claim donations." });
      }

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
        return reply.code(400).send({ success: false, error: "No supporter profile found for your account." });
      }

      const body = (request.body || {}) as Record<string, string | undefined>;
      const { donorPhone, receiptNumber, pan, notes } = body;

      let donor = null;
      if (pan && pan.trim()) {
        const blindIndex = hashPanBlindIndex(pan.trim());
        donor = await prisma.donor.findFirst({ where: { panBlindIndex: blindIndex, supporterId: null } });
      }
      if (!donor && donorPhone && donorPhone.trim()) {
        donor = await prisma.donor.findFirst({ where: { contactPhone: donorPhone.trim(), supporterId: null } });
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
        return reply.code(404).send({
          success: false,
          error: "No unclaimed donor records matched the provided phone, receipt, or PAN coordinates.",
        });
      }

      const existingClaim = await prisma.donorClaimRequest.findFirst({
        where: {
          donorId: donor.id,
          supporterId,
          status: { in: ["PENDING_VERIFICATION", "PENDING_FINANCE_REVIEW"] },
        },
      });

      if (existingClaim) {
        return reply.code(409).send({
          success: false,
          error: "A pending claim request for this donor record is already under review.",
        });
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
        clientIp: getClientIp(request),
        sanitizedDiff: {
          claimId: claim.id,
          donorId: donor.id,
          supporterId,
          verificationMethod: claim.verificationMethod,
        },
      });

      return reply.code(201).send(
        sanitizeBigInt({
          success: true,
          message: "Your donation claim request has been submitted to sanctuary finance review.",
          claim,
        })
      );
    } catch (err: unknown) {
      const error = err as Error;
      console.error("[CLAIM-POST-ERROR]", error);
      return reply.code(500).send({ success: false, error: error.message });
    }
  });

  // GET /api/donations/claims
  app.get("/api/donations/claims", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required" });
      }

      const user = await prisma.userAccount.findUnique({
        where: { id: session.userId },
        include: { supporterAccesses: { where: { isActive: true }, select: { supporterId: true } } },
      });

      const supporterIds = user?.supporterAccesses.map((a) => a.supporterId) || [];

      const claims = await prisma.donorClaimRequest.findMany({
        where: { supporterId: { in: supporterIds } },
        orderBy: { createdAt: "desc" },
        include: {
          donor: {
            select: { legalName: true, contactPhone: true, _count: { select: { donations: true } } },
          },
        },
      });

      return reply.send(sanitizeBigInt({ success: true, claims }));
    } catch (err: unknown) {
      const error = err as Error;
      return reply.code(500).send({ success: false, error: error.message });
    }
  });
}
