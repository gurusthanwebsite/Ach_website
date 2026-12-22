import type { FastifyInstance, FastifyRequest } from "fastify";
import { prisma } from "../../lib/prisma";
import { getCurrentSession } from "../../lib/session";
import { sanitizeBigInt } from "../../lib/bigint";
import { recordAuditLog } from "../../lib/audit";
import { getClientIp } from "../../middleware/auth";
import { ExpenseStatus } from "@prisma/client";

async function requireAdmin(request: FastifyRequest) {
  const session = getCurrentSession(request);
  if (!session) return { status: 401 as const, error: "Authentication required" };

  const user = await prisma.userAccount.findUnique({
    where: { id: session.userId, isActive: true },
    include: { userRoles: true },
  });
  const roles = user?.userRoles.map((r) => r.roleId) || [];
  if (!user || !roles.includes("ADMIN")) {
    return { status: 403 as const, error: "Access denied. Requires ADMIN role." };
  }
  return { status: 200 as const, session, user };
}

export async function adminExpenseRoutes(app: FastifyInstance) {
  // GET /api/admin/expenses (B14)
  app.get("/api/admin/expenses", async (request, reply) => {
    try {
      const auth = await requireAdmin(request);
      if (auth.status !== 200) return reply.code(auth.status).send({ success: false, error: auth.error });

      const query = (request.query || {}) as { status?: string; category?: string };
      const where: { status?: ExpenseStatus; category?: string } = {};
      if (query.status && Object.values(ExpenseStatus).includes(query.status as ExpenseStatus)) {
        where.status = query.status as ExpenseStatus;
      }
      if (query.category?.trim()) {
        where.category = query.category.trim();
      }

      const [expenses, approvedAgg, pendingAgg, rejectedAgg] = await Promise.all([
        prisma.expense.findMany({
          where,
          orderBy: { expenseDate: "desc" },
          take: 200,
          include: {
            createdBy: { select: { id: true, email: true } },
            approvedBy: { select: { id: true, email: true } },
          },
        }),
        prisma.expense.aggregate({ where: { status: "APPROVED" }, _sum: { amountPaise: true } }),
        prisma.expense.aggregate({ where: { status: "PENDING" }, _sum: { amountPaise: true } }),
        prisma.expense.aggregate({ where: { status: "REJECTED" }, _sum: { amountPaise: true } }),
      ]);

      return reply.send(
        sanitizeBigInt({
          success: true,
          expenses,
          summary: {
            totalApprovedPaise: approvedAgg._sum.amountPaise || 0,
            totalPendingPaise: pendingAgg._sum.amountPaise || 0,
            totalRejectedPaise: rejectedAgg._sum.amountPaise || 0,
          },
        })
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load expenses";
      return reply.code(500).send({ success: false, error: msg });
    }
  });

  // POST /api/admin/expenses (B14)
  app.post("/api/admin/expenses", async (request, reply) => {
    try {
      const auth = await requireAdmin(request);
      if (auth.status !== 200) return reply.code(auth.status).send({ success: false, error: auth.error });

      const body = (request.body || {}) as Record<string, unknown>;
      const title = (body.title || "").toString().trim();
      const category = (body.category || "GENERAL").toString().trim();
      const paidTo = body.paidTo ? body.paidTo.toString().trim() : null;
      const paymentMethod = body.paymentMethod ? body.paymentMethod.toString().trim() : null;
      const reference = body.reference ? body.reference.toString().trim() : null;
      const billUrl = body.billUrl ? body.billUrl.toString().trim() : null;
      const notes = body.notes ? body.notes.toString().trim() : null;
      const expenseDate = body.expenseDate ? new Date(body.expenseDate.toString()) : new Date();

      // Strict integer paise handling
      let amountPaise = 0;
      if (body.amountPaise !== undefined && body.amountPaise !== null && body.amountPaise !== "") {
        amountPaise = Math.round(Number(body.amountPaise));
      } else if (body.amountRupees !== undefined) {
        amountPaise = Math.round(Number(body.amountRupees) * 100);
      }

      if (!title || !Number.isInteger(amountPaise) || amountPaise <= 0) {
        return reply.code(400).send({ success: false, error: "Title and strictly positive integer amountPaise are required." });
      }
      if (billUrl && !/^https?:\/\//i.test(billUrl)) {
        return reply.code(400).send({ success: false, error: "Bill URL must start with http:// or https://." });
      }

      const expense = await prisma.expense.create({
        data: {
          title,
          category,
          amountPaise,
          expenseDate: isNaN(expenseDate.getTime()) ? new Date() : expenseDate,
          paidTo,
          paymentMethod,
          reference,
          billUrl,
          notes,
          status: "PENDING",
          createdByUserId: auth.session.userId,
        },
      });

      await recordAuditLog({
        actorUserId: auth.session.userId,
        action: "EXPENSE_CREATED",
        targetEntity: "expenses",
        targetId: expense.id,
        clientIp: getClientIp(request),
        sanitizedDiff: { title, category, amountPaise, paidTo, billUrl },
      });

      return reply.code(201).send(sanitizeBigInt({ success: true, expense }));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to create expense";
      return reply.code(500).send({ success: false, error: msg });
    }
  });

  // PATCH /api/admin/expenses/:id (B14 approve/reject)
  app.patch("/api/admin/expenses/:id", async (request, reply) => {
    try {
      const auth = await requireAdmin(request);
      if (auth.status !== 200) return reply.code(auth.status).send({ success: false, error: auth.error });

      const { id } = request.params as { id: string };
      const body = (request.body || {}) as { status?: string; notes?: string };
      const status = body.status as ExpenseStatus | undefined;

      if (!status || !["APPROVED", "REJECTED"].includes(status)) {
        return reply.code(400).send({ success: false, error: "Status must be APPROVED or REJECTED." });
      }

      const existing = await prisma.expense.findUnique({ where: { id } });
      if (!existing) {
        return reply.code(404).send({ success: false, error: "Expense not found." });
      }

      const updated = await prisma.expense.update({
        where: { id },
        data: {
          status,
          approvedByUserId: auth.session.userId,
          approvedAt: new Date(),
          ...(body.notes !== undefined ? { notes: body.notes } : {}),
        },
      });

      if (status === "APPROVED" && existing.status !== "APPROVED") {
        await prisma.ledgerEntry.create({
          data: {
            entryType: "EXPENSE",
            amountPaisa: BigInt(updated.amountPaise),
            currency: "INR",
            cause: updated.category,
            expenseId: updated.id,
            reference: updated.reference || updated.title,
            notes: `Approved expense: ${updated.title}`,
            createdByUserId: auth.session.userId,
          },
        });
      }

      await recordAuditLog({
        actorUserId: auth.session.userId,
        action: status === "APPROVED" ? "EXPENSE_APPROVED" : "EXPENSE_REJECTED",
        targetEntity: "expenses",
        targetId: id,
        clientIp: getClientIp(request),
        sanitizedDiff: { title: existing.title, amountPaise: existing.amountPaise, status },
      });

      return reply.send(sanitizeBigInt({ success: true, expense: updated }));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update expense";
      return reply.code(500).send({ success: false, error: msg });
    }
  });

  // GET /api/admin/reconciliation (B15)
  app.get("/api/admin/reconciliation", async (request, reply) => {
    try {
      const auth = await requireAdmin(request);
      if (auth.status !== 200) return reply.code(auth.status).send({ success: false, error: auth.error });

      const [donationAgg, refundAgg, approvedExpAgg, pendingExpAgg] = await Promise.all([
        prisma.donation.aggregate({
          where: { settlementStatus: { in: ["SETTLED", "PARTIALLY_REFUNDED", "REFUNDED"] } },
          _sum: { amountPaisa: true },
          _count: { id: true },
        }),
        prisma.paymentRefund.aggregate({
          where: { status: { in: ["PENDING", "PROCESSED"] } },
          _sum: { amountPaisa: true },
          _count: { id: true },
        }),
        prisma.expense.aggregate({
          where: { status: "APPROVED" },
          _sum: { amountPaise: true },
          _count: { id: true },
        }),
        prisma.expense.aggregate({
          where: { status: "PENDING" },
          _sum: { amountPaise: true },
          _count: { id: true },
        }),
      ]);

      const grossDonationsPaise = Number(donationAgg._sum.amountPaisa || 0);
      const totalRefundsPaise = Number(refundAgg._sum.amountPaisa || 0);
      const netDonationsPaise = grossDonationsPaise - totalRefundsPaise;
      const approvedExpensesPaise = Number(approvedExpAgg._sum.amountPaise || 0);
      const pendingExpensesPaise = Number(pendingExpAgg._sum.amountPaise || 0);
      const netBalancePaise = netDonationsPaise - approvedExpensesPaise;

      return reply.send({
        success: true,
        reconciliation: {
          grossDonationsPaise,
          donationsCount: donationAgg._count.id,
          totalRefundsPaise,
          refundsCount: refundAgg._count.id,
          netDonationsPaise,
          approvedExpensesPaise,
          approvedExpensesCount: approvedExpAgg._count.id,
          pendingExpensesPaise,
          pendingExpensesCount: pendingExpAgg._count.id,
          netBalancePaise,
        },
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load reconciliation";
      return reply.code(500).send({ success: false, error: msg });
    }
  });

  // GET /api/admin/security/sessions (B17)
  app.get("/api/admin/security/sessions", async (request, reply) => {
    try {
      const auth = await requireAdmin(request);
      if (auth.status !== 200) return reply.code(auth.status).send({ success: false, error: auth.error });

      const [sessions, loginAttempts] = await Promise.all([
        prisma.userSession.findMany({
          orderBy: { createdAt: "desc" },
          take: 50,
          include: {
            user: {
              select: {
                id: true,
                email: true,
                userRoles: { select: { roleId: true } },
                phoneAssociations: { where: { isPrimary: true }, select: { phoneE164: true } },
              },
            },
          },
        }),
        prisma.loginAttempt.findMany({
          orderBy: { createdAt: "desc" },
          take: 50,
        }),
      ]);

      return reply.send(
        sanitizeBigInt({
          success: true,
          currentSessionId: auth.session.sid || null,
          sessions: sessions.map((s) => ({
            id: s.id,
            userId: s.userId,
            userEmail: s.user.email,
            userPhone: s.user.phoneAssociations[0]?.phoneE164 || null,
            roles: s.user.userRoles.map((r) => r.roleId),
            ipAddress: s.ipAddress,
            userAgent: s.userAgent,
            expiresAt: s.expiresAt,
            revokedAt: s.revokedAt,
            createdAt: s.createdAt,
            isActive: !s.revokedAt && s.expiresAt > new Date(),
          })),
          loginAttempts,
        })
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load sessions";
      return reply.code(500).send({ success: false, error: msg });
    }
  });

  // POST /api/admin/security/sessions/:id/revoke (B17)
  app.post("/api/admin/security/sessions/:id/revoke", async (request, reply) => {
    try {
      const auth = await requireAdmin(request);
      if (auth.status !== 200) return reply.code(auth.status).send({ success: false, error: auth.error });

      const { id } = request.params as { id: string };
      const existing = await prisma.userSession.findUnique({ where: { id } });
      if (!existing) {
        return reply.code(404).send({ success: false, error: "Session not found." });
      }

      const updated = await prisma.userSession.update({
        where: { id },
        data: { revokedAt: new Date(), revokedByUserId: auth.session.userId },
      });

      await recordAuditLog({
        actorUserId: auth.session.userId,
        action: "SESSION_REVOKED",
        targetEntity: "user_sessions",
        targetId: id,
        clientIp: getClientIp(request),
        sanitizedDiff: { targetUserId: existing.userId },
      });

      return reply.send(sanitizeBigInt({ success: true, session: updated }));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to revoke session";
      return reply.code(500).send({ success: false, error: msg });
    }
  });
}
