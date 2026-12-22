import type { FastifyInstance } from "fastify";
import crypto from "crypto";
import { prisma } from "../../lib/prisma";
import { getCurrentSession } from "../../lib/session";
import { sanitizeBigInt } from "../../lib/bigint";
import { recordAuditLog } from "../../lib/audit";
import {
  rupeesToPaisa,
  paisaToRupees,
  encryptPan,
  hashPanBlindIndex,
  issueNextFyReceiptNumber,
} from "../../lib/financial";
import {
  getRazorpayCredentials,
  createRazorpayOrder,
  verifyRazorpayCheckoutSignature,
  verifyRazorpayWebhookSignature,
} from "../../lib/razorpay";
import { buildReceiptPdfBuffer } from "../../lib/receipt-pdf";
import { getClientIp } from "../../middleware/auth";
import { DonorType } from "@prisma/client";

const MIN_DONATION_RUPEES = 10;
const MAX_DONATION_RUPEES = 10_000_000;

function normalizeMobile(raw: string): string | null {
  const cleaned = raw.replace(/\s+/g, "").replace(/-/g, "");
  if (!cleaned) return null;
  const e164 = cleaned.startsWith("+")
    ? cleaned
    : cleaned.length === 10
    ? `+91${cleaned}`
    : `+${cleaned}`;
  return /^\+[1-9]\d{9,14}$/.test(e164) ? e164 : null;
}

export async function donationRoutes(app: FastifyInstance) {
  // POST /api/donations — DISABLED (no unverified/simulated donations allowed)
  app.post("/api/donations", async (_request, reply) => {
    return reply.code(410).send({
      success: false,
      error: "Direct unverified donations are disabled. Please initiate payment via /api/donations/order and verify via /api/donations/verify.",
    });
  });

  // POST /api/donations/order — Create PENDING donation + Razorpay Order
  app.post("/api/donations/order", async (request, reply) => {
    try {
      const ipAddress = getClientIp(request);

      // Rate-limit order creation per IP (max 15 orders / 15 minutes)
      const now = new Date();
      const bucketKey = `donation_order:${ipAddress}`;
      const existingBucket = await prisma.rateLimitBucket.findUnique({ where: { bucketKey } });
      if (existingBucket && existingBucket.windowExpiresAt > now) {
        if (existingBucket.hitCount >= 15) {
          return reply.code(429).send({
            success: false,
            error: "Too many payment attempts. Please wait a few minutes before trying again.",
          });
        }
        await prisma.rateLimitBucket.update({
          where: { bucketKey },
          data: { hitCount: { increment: 1 } },
        });
      } else {
        await prisma.rateLimitBucket.upsert({
          where: { bucketKey },
          create: { bucketKey, hitCount: 1, windowExpiresAt: new Date(now.getTime() + 15 * 60 * 1000) },
          update: { hitCount: 1, windowExpiresAt: new Date(now.getTime() + 15 * 60 * 1000) },
        });
      }

      const session = getCurrentSession(request);
      const body = (request.body || {}) as Record<string, unknown>;

      const rawAmount = body.amount !== undefined ? body.amount : body.amountRupees;
      const parsedAmount = Number(rawAmount);
      if (!Number.isFinite(parsedAmount) || parsedAmount < MIN_DONATION_RUPEES || parsedAmount > MAX_DONATION_RUPEES) {
        return reply.code(400).send({
          success: false,
          error: `Please enter a valid contribution amount between ₹${MIN_DONATION_RUPEES} and ₹${MAX_DONATION_RUPEES.toLocaleString("en-IN")}.`,
        });
      }

      const legalName = String(body.legalName || "").trim();
      if (!legalName || legalName.length < 2) {
        return reply.code(400).send({ success: false, error: "Donor full name is required." });
      }

      const rawPhone = String(body.contactPhone || body.phone || "").trim();
      const normalizedPhone = normalizeMobile(rawPhone);
      if (!normalizedPhone) {
        return reply.code(400).send({
          success: false,
          error: "Please enter a valid 10-digit Indian mobile number or international number with country code.",
        });
      }

      const rawEmail = String(body.contactEmail || body.email || "").trim();
      if (rawEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
        return reply.code(400).send({ success: false, error: "Please enter a valid email address." });
      }

      const rawPan = String(body.pan || "").trim().toUpperCase();
      if (rawPan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(rawPan)) {
        return reply.code(400).send({ success: false, error: "Invalid PAN format (expected e.g. ABCDE1234F)." });
      }

      const purpose = String(body.purpose || "ANNADANAM").trim().slice(0, 50) || "ANNADANAM";
      const donorType = (String(body.donorType || "INDIVIDUAL").toUpperCase() as DonorType) || "INDIVIDUAL";
      const addressStreet = (body.addressStreet || body.addressLine1 || "") as string;
      const city = (body.city || "") as string;
      const stateCode = (body.stateCode || body.stateProvince || "") as string;
      const country = String(body.country || "India").trim() || "India";
      const referralCode = (body.referralCode || "") as string;

      let linkedSupporterId: string | null = null;
      let actorUserId: string | null = null;
      if (session) {
        actorUserId = session.userId;
        const access = await prisma.accountSupporterAccess.findFirst({
          where: { userAccountId: session.userId, isActive: true, accessType: "PRIMARY_OWNER" },
          select: { supporterId: true },
        });
        linkedSupporterId = access?.supporterId || null;
      }

      const panDetails = rawPan ? encryptPan(rawPan) : null;

      let donor = panDetails
        ? await prisma.donor.findFirst({ where: { panBlindIndex: panDetails.blindIndex } })
        : null;
      if (!donor) {
        donor = await prisma.donor.findFirst({ where: { contactPhone: normalizedPhone } });
      }

      if (donor) {
        donor = await prisma.donor.update({
          where: { id: donor.id },
          data: {
            legalName,
            supporterId: donor.supporterId || linkedSupporterId,
            contactEmail: rawEmail || donor.contactEmail,
            addressStreet: addressStreet.trim() || donor.addressStreet,
            city: city.trim() || donor.city,
            stateCode: stateCode.trim() || donor.stateCode,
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
            legalName,
            contactPhone: normalizedPhone,
            contactEmail: rawEmail || null,
            addressStreet: addressStreet.trim() || null,
            city: city.trim() || null,
            stateCode: stateCode.trim() || null,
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

      const { keyId } = getRazorpayCredentials();
      const amountPaisa = rupeesToPaisa(parsedAmount);
      const idempotencyKey = crypto.randomUUID();

      const { donation, transaction } = await prisma.$transaction(async (tx) => {
        const d = await tx.donation.create({
          data: {
            donorId: donor.id,
            referralCodeId: referralRecord?.id || null,
            amountPaisa,
            currency: "INR",
            purpose,
            is80gRequested: false,
            settlementStatus: "PENDING",
            createdAt: now,
          },
        });
        const t = await tx.paymentTransaction.create({
          data: {
            donationId: d.id,
            transactionType: "CHARGE",
            amountPaisa,
            currency: "INR",
            gatewayName: "RAZORPAY",
            idempotencyKey,
            status: "INITIATED",
            createdAt: now,
          },
        });
        return { donation: d, transaction: t };
      });

      let rzpOrder;
      try {
        rzpOrder = await createRazorpayOrder({
          amountPaisa: Number(amountPaisa),
          currency: "INR",
          receipt: donation.id,
          notes: {
            donationId: donation.id,
            cause: purpose,
            donorMobile: normalizedPhone,
            referralCode: referralRecord?.code || "",
          },
        });
      } catch (rzpErr) {
        const errMsg = rzpErr instanceof Error ? rzpErr.message : "Payment gateway unavailable";
        await prisma.$transaction([
          prisma.donation.update({ where: { id: donation.id }, data: { settlementStatus: "FAILED" } }),
          prisma.paymentTransaction.update({
            where: { id: transaction.id },
            data: { status: "FAILED", failureReason: errMsg },
          }),
        ]);
        return reply.code(502).send({
          success: false,
          error: "Unable to initiate Razorpay order. Please try again shortly.",
        });
      }

      await prisma.paymentTransaction.update({
        where: { id: transaction.id },
        data: { gatewayOrderId: rzpOrder.id },
      });

      await recordAuditLog({
        actorUserId,
        action: "DONATION_ORDER_CREATED",
        targetEntity: "donations",
        targetId: donation.id,
        clientIp: ipAddress,
        sanitizedDiff: {
          donationId: donation.id,
          orderId: rzpOrder.id,
          amountPaisa: amountPaisa.toString(),
          purpose,
          referralCode: referralRecord?.code || null,
        },
      });

      return reply.code(201).send(
        sanitizeBigInt({
          success: true,
          donationId: donation.id,
          orderId: rzpOrder.id,
          amountPaisa: Number(amountPaisa),
          amountRupees: paisaToRupees(amountPaisa),
          currency: "INR",
          keyId,
          purpose,
          donor: {
            legalName: donor.legalName,
            contactPhone: donor.contactPhone,
            contactEmail: donor.contactEmail,
          },
        })
      );
    } catch (err: unknown) {
      console.error("[DONATION-ORDER-ERROR]", err);
      return reply.code(500).send({ success: false, error: "Failed to initiate contribution order." });
    }
  });

  // POST /api/donations/verify — Verify Razorpay Checkout signature & mark PAID
  app.post("/api/donations/verify", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      const body = (request.body || {}) as Record<string, string | undefined>;
      const donationId = String(body.donationId || "").trim();
      const orderId = String(body.razorpay_order_id || "").trim();
      const paymentId = String(body.razorpay_payment_id || "").trim();
      const signature = String(body.razorpay_signature || "").trim();

      if (!donationId || !orderId || !paymentId || !signature) {
        return reply.code(400).send({
          success: false,
          error: "Missing Razorpay payment verification parameters.",
        });
      }

      const isValid = verifyRazorpayCheckoutSignature({ orderId, paymentId, signature });
      if (!isValid) {
        await recordAuditLog({
          actorUserId: session?.userId || null,
          action: "DONATION_VERIFY_FAILED",
          targetEntity: "donations",
          targetId: donationId,
          clientIp: getClientIp(request),
          sanitizedDiff: { donationId, orderId, paymentId, reason: "INVALID_SIGNATURE" },
        });
        return reply.code(400).send({
          success: false,
          error: "Payment signature verification failed.",
        });
      }

      const now = new Date();
      const outcome = await prisma.$transaction(async (tx) => {
        const txRow = await tx.paymentTransaction.findFirst({
          where: { donationId, gatewayOrderId: orderId },
          include: {
            donation: {
              include: {
                donor: true,
                receipt: true,
                referralCode: {
                  include: { leaderNode: { include: { supporter: { select: { id: true, displayName: true } } } } },
                },
              },
            },
          },
        });

        if (!txRow) {
          return { notFound: true as const };
        }

        // Idempotent if already settled with the same paymentId
        if (txRow.donation.settlementStatus === "SETTLED" && txRow.donation.receipt) {
          return {
            notFound: false as const,
            alreadySettled: true,
            donation: txRow.donation,
            receipt: txRow.donation.receipt,
          };
        }

        const updatedDonation = await tx.donation.update({
          where: { id: txRow.donationId },
          data: { settlementStatus: "SETTLED" },
        });

        await tx.paymentTransaction.update({
          where: { id: txRow.id },
          data: {
            status: "SUCCESS",
            gatewayPaymentId: paymentId,
            settledAt: now,
          },
        });

        const receiptNumber = await issueNextFyReceiptNumber(tx, now);
        const receipt = await tx.donationReceipt.create({
          data: {
            donationId: txRow.donationId,
            receiptNumber,
            is80gCompliant: false,
            approvalStatus: "ISSUED",
            approvedById: session?.userId || null,
            storagePath: `/api/donations/${txRow.donationId}/receipt/pdf`,
            issuedAt: now,
            createdAt: now,
          },
        });

        await tx.ledgerEntry.create({
          data: {
            entryType: "DONATION",
            amountPaisa: txRow.amountPaisa,
            currency: "INR",
            cause: txRow.donation.purpose,
            donationId: txRow.donationId,
            gatewayPaymentId: paymentId,
            reference: receiptNumber,
            notes: `Razorpay payment verified (${orderId})`,
            createdByUserId: session?.userId || null,
          },
        });

        return {
          notFound: false as const,
          alreadySettled: false,
          donation: { ...txRow.donation, settlementStatus: updatedDonation.settlementStatus },
          receipt,
        };
      });

      if (outcome.notFound) {
        return reply.code(404).send({ success: false, error: "Donation order record not found." });
      }

      if (!outcome.alreadySettled) {
        await recordAuditLog({
          actorUserId: session?.userId || null,
          action: "DONATION_PAID",
          targetEntity: "donations",
          targetId: donationId,
          clientIp: getClientIp(request),
          sanitizedDiff: {
            donationId,
            orderId,
            paymentId,
            receiptNumber: outcome.receipt.receiptNumber,
            amountPaisa: outcome.donation.amountPaisa.toString(),
            purpose: outcome.donation.purpose,
            referralCode: outcome.donation.referralCode?.code || null,
          },
        });

        const leaderSupporterId = outcome.donation.referralCode?.leaderNode?.supporter?.id;
        if (leaderSupporterId) {
          const leaderAcct = await prisma.accountSupporterAccess.findFirst({
            where: { supporterId: leaderSupporterId, accessType: "PRIMARY_OWNER", isActive: true },
            select: { userAccountId: true },
          });
          if (leaderAcct) {
            await prisma.notification.create({
              data: {
                userId: leaderAcct.userAccountId,
                type: "DONATION",
                title: "New Referral Contribution Received",
                body: `₹${paisaToRupees(outcome.donation.amountPaisa).toLocaleString("en-IN")} (${outcome.donation.purpose}) attributed to ${outcome.donation.referralCode?.code}.`,
              },
            });
          }
        }
      }

      return reply.send(
        sanitizeBigInt({
          success: true,
          paymentStatus: "PAID",
          donationId,
          orderId,
          paymentId,
          receiptNumber: outcome.receipt.receiptNumber,
          amountRupees: paisaToRupees(outcome.donation.amountPaisa),
          purpose: outcome.donation.purpose,
          issuedAt: outcome.receipt.issuedAt,
          donorName: outcome.donation.donor.legalName,
        })
      );
    } catch (err: unknown) {
      console.error("[DONATION-VERIFY-ERROR]", err);
      return reply.code(500).send({ success: false, error: "Failed to verify payment." });
    }
  });

  // POST /api/donations/:id/failed — Mark a PENDING order as FAILED on checkout failure
  app.post("/api/donations/:id/failed", async (request, reply) => {
    try {
      const { id } = request.params as { id: string };
      const body = ((request.body || {}) as Record<string, string | undefined>);
      const reason = String(body.reason || "Checkout payment failed").slice(0, 300);

      const donation = await prisma.donation.findUnique({
        where: { id },
        include: { transactions: { take: 1 } },
      });
      if (!donation) {
        return reply.code(404).send({ success: false, error: "Donation not found." });
      }
      if (donation.settlementStatus === "SETTLED") {
        return reply.code(409).send({ success: false, error: "Settled donation cannot be marked failed." });
      }

      await prisma.$transaction([
        prisma.donation.update({ where: { id }, data: { settlementStatus: "FAILED" } }),
        ...(donation.transactions[0]
          ? [
              prisma.paymentTransaction.update({
                where: { id: donation.transactions[0].id },
                data: { status: "FAILED", failureReason: reason },
              }),
            ]
          : []),
      ]);

      await recordAuditLog({
        action: "DONATION_PAYMENT_FAILED",
        targetEntity: "donations",
        targetId: id,
        clientIp: getClientIp(request),
        sanitizedDiff: { donationId: id, reason },
      });

      return reply.send({ success: true, status: "FAILED" });
    } catch (err: unknown) {
      console.error("[DONATION-FAIL-ERROR]", err);
      return reply.code(500).send({ success: false, error: "Failed to update donation status." });
    }
  });

  // POST /api/webhooks/razorpay — Raw-body HMAC verified, idempotent webhook handler
  app.register(async (scoped) => {
    scoped.addContentTypeParser("application/json", { parseAs: "buffer" }, (_req, body, done) => {
      done(null, body);
    });

    scoped.post("/api/webhooks/razorpay", async (request, reply) => {
      try {
        const rawBody = request.body as Buffer;
        const signature = String(request.headers["x-razorpay-signature"] || "");
        if (!rawBody || !verifyRazorpayWebhookSignature({ rawBody, signature })) {
          return reply.code(401).send({ success: false, error: "Invalid webhook signature." });
        }

        const payload = JSON.parse(rawBody.toString("utf8")) as {
          event?: string;
          payload?: {
            payment?: { entity?: { id?: string; order_id?: string; amount?: number; error_description?: string } };
            refund?: { entity?: { id?: string; payment_id?: string; amount?: number } };
          };
        };

        const eventType = payload.event || "unknown";
        const rawEventId = String(request.headers["x-razorpay-event-id"] || "").trim();
        const paymentEntity = payload.payload?.payment?.entity;
        const refundEntity = payload.payload?.refund?.entity;
        const gatewayEventId =
          rawEventId ||
          `${eventType}:${paymentEntity?.id || refundEntity?.id || crypto.createHash("sha256").update(rawBody).digest("hex").slice(0, 24)}`;

        // Idempotency check on PaymentWebhookEvent
        const existingEvt = await prisma.paymentWebhookEvent.findUnique({
          where: { gatewayName_gatewayEventId: { gatewayName: "RAZORPAY", gatewayEventId } },
        });
        if (existingEvt && existingEvt.status === "PROCESSED") {
          return reply.send({ success: true, duplicate: true });
        }

        const webhookRow = existingEvt
          ? existingEvt
          : await prisma.paymentWebhookEvent.create({
              data: {
                gatewayName: "RAZORPAY",
                gatewayEventId,
                eventType,
                payloadJsonb: payload as object,
                status: "PROCESSING",
              },
            });

        const now = new Date();

        if (eventType === "payment.captured" && paymentEntity?.order_id && paymentEntity?.id) {
          const rzpOrderId = paymentEntity.order_id;
          const rzpPaymentId = paymentEntity.id;

          await prisma.$transaction(async (tx) => {
            const existingByPayment = await tx.paymentTransaction.findUnique({
              where: { gatewayPaymentId: rzpPaymentId },
            });
            if (existingByPayment) return;

            const txRow = await tx.paymentTransaction.findFirst({
              where: { gatewayOrderId: rzpOrderId },
              include: { donation: { include: { receipt: true } } },
            });
            if (!txRow) return;

            if (txRow.donation.settlementStatus !== "SETTLED") {
              await tx.donation.update({
                where: { id: txRow.donationId },
                data: { settlementStatus: "SETTLED" },
              });
            }
            await tx.paymentTransaction.update({
              where: { id: txRow.id },
              data: { status: "SUCCESS", gatewayPaymentId: rzpPaymentId, settledAt: now },
            });

            if (!txRow.donation.receipt) {
              const receiptNumber = await issueNextFyReceiptNumber(tx, now);
              await tx.donationReceipt.create({
                data: {
                  donationId: txRow.donationId,
                  receiptNumber,
                  is80gCompliant: false,
                  approvalStatus: "ISSUED",
                  storagePath: `/api/donations/${txRow.donationId}/receipt/pdf`,
                  issuedAt: now,
                  createdAt: now,
                },
              });
              await tx.ledgerEntry.create({
                data: {
                  entryType: "DONATION",
                  amountPaisa: txRow.amountPaisa,
                  currency: "INR",
                  cause: txRow.donation.purpose,
                  donationId: txRow.donationId,
                  gatewayPaymentId: rzpPaymentId,
                  reference: receiptNumber,
                  notes: `Razorpay webhook payment.captured (${rzpOrderId})`,
                },
              });
            }
          });

          await recordAuditLog({
            action: "DONATION_WEBHOOK_CAPTURED",
            targetEntity: "payment_webhook_events",
            targetId: webhookRow.id,
            sanitizedDiff: { gatewayEventId, orderId: rzpOrderId, paymentId: rzpPaymentId },
          });
        } else if (eventType === "payment.failed" && paymentEntity?.order_id) {
          const rzpOrderId = paymentEntity.order_id;
          const reason = paymentEntity.error_description || "Payment failed at gateway";
          const txRow = await prisma.paymentTransaction.findFirst({
            where: { gatewayOrderId: rzpOrderId },
            include: { donation: true },
          });
          if (txRow && txRow.donation.settlementStatus === "PENDING") {
            await prisma.$transaction([
              prisma.donation.update({
                where: { id: txRow.donationId },
                data: { settlementStatus: "FAILED" },
              }),
              prisma.paymentTransaction.update({
                where: { id: txRow.id },
                data: { status: "FAILED", failureReason: reason },
              }),
            ]);
            await recordAuditLog({
              action: "DONATION_WEBHOOK_FAILED",
              targetEntity: "donations",
              targetId: txRow.donationId,
              sanitizedDiff: { gatewayEventId, orderId: rzpOrderId, reason },
            });
          }
        } else if (eventType === "refund.processed" && refundEntity?.payment_id && refundEntity?.id) {
          const rzpPaymentId = refundEntity.payment_id;
          const rzpRefundId = refundEntity.id;
          const refundAmountPaisa = BigInt(refundEntity.amount || 0);

          await prisma.$transaction(async (tx) => {
            const txRow = await tx.paymentTransaction.findUnique({
              where: { gatewayPaymentId: rzpPaymentId },
              include: { donation: true, refunds: true },
            });
            if (!txRow) return;

            const existingRefund = await tx.paymentRefund.findUnique({
              where: { gatewayRefundId: rzpRefundId },
            });
            if (existingRefund) {
              if (existingRefund.status !== "PROCESSED") {
                await tx.paymentRefund.update({
                  where: { id: existingRefund.id },
                  data: { status: "PROCESSED", processedAt: now },
                });
              }
            } else {
              const existingLedger = await tx.ledgerEntry.findFirst({
                where: { reference: rzpRefundId, entryType: "REFUND" },
              });
              if (!existingLedger && refundAmountPaisa > BigInt(0)) {
                await tx.ledgerEntry.create({
                  data: {
                    entryType: "REFUND",
                    amountPaisa: refundAmountPaisa,
                    currency: "INR",
                    cause: txRow.donation.purpose,
                    donationId: txRow.donationId,
                    gatewayPaymentId: rzpPaymentId,
                    reference: rzpRefundId,
                    notes: `Razorpay webhook refund.processed`,
                  },
                });
              }
            }
          });

          await recordAuditLog({
            action: "DONATION_WEBHOOK_REFUNDED",
            targetEntity: "payment_webhook_events",
            targetId: webhookRow.id,
            sanitizedDiff: { gatewayEventId, paymentId: rzpPaymentId, refundId: rzpRefundId },
          });
        }

        await prisma.paymentWebhookEvent.update({
          where: { id: webhookRow.id },
          data: { status: "PROCESSED", processedAt: now },
        });

        return reply.send({ success: true, processed: true });
      } catch (err: unknown) {
        console.error("[RAZORPAY-WEBHOOK-ERROR]", err);
        return reply.code(500).send({ success: false, error: "Webhook processing failed." });
      }
    });
  });

  // GET /api/donations/:id/receipt/pdf — Auth-required PDF receipt download (owner or ADMIN)
  app.get("/api/donations/:id/receipt/pdf", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required to download receipt." });
      }

      const { id } = request.params as { id: string };
      const user = await prisma.userAccount.findUnique({
        where: { id: session.userId, isActive: true },
        include: {
          userRoles: true,
          supporterAccesses: { where: { isActive: true }, select: { supporterId: true } },
          phoneAssociations: { where: { isActive: true }, select: { phoneE164: true } },
        },
      });
      if (!user) {
        return reply.code(401).send({ success: false, error: "User account not found." });
      }

      const donation = await prisma.donation.findUnique({
        where: { id },
        include: {
          donor: true,
          receipt: true,
          transactions: { orderBy: { createdAt: "desc" }, take: 1 },
        },
      });

      if (!donation || !donation.receipt) {
        return reply.code(404).send({ success: false, error: "Receipt not found for this contribution." });
      }

      const isAdmin = user.userRoles.some((r) => r.roleId === "ADMIN");
      const supporterIds = user.supporterAccesses.map((a) => a.supporterId);
      const phones = user.phoneAssociations.map((p) => p.phoneE164);
      const isOwner =
        (Boolean(donation.donor.supporterId) && supporterIds.includes(donation.donor.supporterId!)) ||
        (Boolean(donation.donor.contactPhone) && phones.includes(donation.donor.contactPhone!));

      if (!isAdmin && !isOwner) {
        return reply.code(403).send({ success: false, error: "Access denied to this receipt." });
      }

      const tx = donation.transactions[0];
      const pdfBuf = buildReceiptPdfBuffer({
        receiptNumber: donation.receipt.receiptNumber,
        issuedAt: (donation.receipt.issuedAt || donation.createdAt).toISOString().slice(0, 10),
        donorName: donation.donor.legalName,
        donorPhone: donation.donor.contactPhone || "Not provided",
        donorEmail: donation.donor.contactEmail,
        donorCityState: [donation.donor.city, donation.donor.stateCode, donation.donor.country].filter(Boolean).join(", "),
        maskedPan: donation.donor.panLastFour ? `XXXXXX${donation.donor.panLastFour}` : null,
        amountRupees: paisaToRupees(donation.amountPaisa),
        cause: donation.purpose,
        paymentId: tx?.gatewayPaymentId || null,
        orderId: tx?.gatewayOrderId || null,
        paymentMethod: tx?.gatewayName || "RAZORPAY",
        is80gCompliant: donation.receipt.is80gCompliant,
      });

      const safeFile = donation.receipt.receiptNumber.replace(/[^A-Za-z0-9_-]/g, "-");
      return reply
        .header("Content-Type", "application/pdf")
        .header("Content-Disposition", `attachment; filename="receipt-${safeFile}.pdf"`)
        .send(pdfBuf);
    } catch (err: unknown) {
      console.error("[RECEIPT-PDF-ERROR]", err);
      return reply.code(500).send({ success: false, error: "Failed to generate receipt PDF." });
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
