import { prisma } from "./prisma";
import { Prisma } from "@prisma/client";
import crypto from "crypto";

const GENESIS_HASH = "0000000000000000000000000000000000000000000000000000000000000000";

interface AuditLogInput {
  actorUserId?: string | null;
  action: string;
  targetEntity: string;
  targetId: string;
  clientIp?: string | null;
  sanitizedDiff: Record<string, unknown>;
}

/**
 * Appends an audit log record with continuous SHA-256 cryptographic chaining.
 */
export async function recordAuditLog(input: AuditLogInput) {
  try {
    // 1. Fetch latest audit log row to retrieve prev_record_hash
    const lastLog = await prisma.auditLog.findFirst({
      orderBy: { id: "desc" },
      select: { recordHash: true },
    });

    const prevRecordHash = lastLog?.recordHash || GENESIS_HASH;
    const now = new Date();

    // 2. Compute canonical SHA-256 digest
    const diffJson = JSON.stringify(input.sanitizedDiff || {});
    const canonicalString = [
      input.actorUserId || "ANONYMOUS",
      input.action,
      input.targetEntity,
      input.targetId,
      input.clientIp || "UNKNOWN",
      diffJson,
      now.toISOString(),
      prevRecordHash,
    ].join("|");

    const recordHash = crypto.createHash("sha256").update(canonicalString).digest("hex");

    // 3. Insert append-only record
    return await prisma.auditLog.create({
      data: {
        actorUserId: input.actorUserId || null,
        action: input.action,
        targetEntity: input.targetEntity,
        targetId: input.targetId,
        clientIp: input.clientIp || null,
        sanitizedDiff: (input.sanitizedDiff || {}) as Prisma.InputJsonValue,
        recordHash,
        prevRecordHash,
        createdAt: now,
      },
    });
  } catch (err) {
    console.error("[AUDIT-LOG-ERROR] Failed to record audit log:", err);
    // Non-blocking for MVP user flow, but logged
  }
}
