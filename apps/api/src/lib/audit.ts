import { prisma } from "./prisma";
import { Prisma } from "@prisma/client";
import crypto from "crypto";

const GENESIS_HASH = "0000000000000000000000000000000000000000000000000000000000000000";
const AUDIT_LOCK_KEY = 948271;

export interface AuditChainVerificationResult {
  verified: boolean;
  chainLinkageVerified: boolean;
  payloadIntegrityVerified: boolean;
  isFullHistory: boolean;
  totalRecords: number;
  checkedCount: number;
  chainLinkVerifiedCount: number;
  payloadVerifiedCount: number;
  legacyPayloadUnverifiableCount: number;
  brokenAtId: string | null;
  reason: string | null;
}

function canonicalSort(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalSort);
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(record).sort()) {
      sorted[key] = canonicalSort(record[key]);
    }
    return sorted;
  }
  return value;
}

export function canonicalStringify(value: unknown): string {
  return JSON.stringify(canonicalSort(value ?? {}));
}

function computeAuditHash(params: {
  actorUserId?: string | null;
  action: string;
  targetEntity: string;
  targetId: string;
  clientIp?: string | null;
  diffJson: string;
  createdAtIso: string;
  prevRecordHash: string;
}): string {
  const canonicalString = [
    params.actorUserId || "ANONYMOUS",
    params.action,
    params.targetEntity,
    params.targetId,
    params.clientIp || "UNKNOWN",
    params.diffJson,
    params.createdAtIso,
    params.prevRecordHash,
  ].join("|");
  return crypto.createHash("sha256").update(canonicalString).digest("hex");
}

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
 * Uses a PostgreSQL transaction advisory lock to serialize concurrent writes.
 */
export async function recordAuditLog(input: AuditLogInput) {
  try {
    return await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${AUDIT_LOCK_KEY})`;

      const lastLog = await tx.auditLog.findFirst({
        orderBy: { id: "desc" },
        select: { recordHash: true },
      });

      const prevRecordHash = lastLog?.recordHash || GENESIS_HASH;
      const now = new Date();
      const diffJson = canonicalStringify(input.sanitizedDiff || {});
      const recordHash = computeAuditHash({
        actorUserId: input.actorUserId,
        action: input.action,
        targetEntity: input.targetEntity,
        targetId: input.targetId,
        clientIp: input.clientIp,
        diffJson,
        createdAtIso: now.toISOString(),
        prevRecordHash,
      });

      return await tx.auditLog.create({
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
    });
  } catch (err) {
    console.error("[AUDIT-LOG-ERROR] Failed to record audit log:", err);
  }
}

/**
 * Cryptographically verifies the SHA-256 prev_record_hash linkage across audit logs.
 * Verifies the entire audit history by default; clearly reports `isFullHistory` if limited.
 */
export async function verifyAuditLogChain(options?: { limit?: number }): Promise<AuditChainVerificationResult> {
  const maxRecords = options?.limit && options.limit > 0 ? options.limit : null;
  const totalRecords = await prisma.auditLog.count();
  const sha256Hex = /^[a-f0-9]{64}$/i;
  const batchSize = 500;

  let cursorId: bigint | null = null;
  let prevRowHash: string | null = null;
  let checkedCount = 0;
  let chainLinkVerifiedCount = 0;
  let payloadVerifiedCount = 0;
  let legacyPayloadUnverifiableCount = 0;

  const failResult = (brokenAtId: string, reason: string): AuditChainVerificationResult => ({
    verified: false,
    chainLinkageVerified: false,
    payloadIntegrityVerified: false,
    isFullHistory: false,
    totalRecords,
    checkedCount,
    chainLinkVerifiedCount,
    payloadVerifiedCount,
    legacyPayloadUnverifiableCount,
    brokenAtId,
    reason,
  });

  while (true) {
    const remaining = maxRecords !== null ? maxRecords - checkedCount : batchSize;
    if (remaining <= 0) break;

    const take = Math.min(batchSize, remaining);
    const batch: Array<{
      id: bigint;
      actorUserId: string | null;
      action: string;
      targetEntity: string;
      targetId: string;
      clientIp: string | null;
      sanitizedDiff: Prisma.JsonValue;
      recordHash: string;
      prevRecordHash: string;
      createdAt: Date;
    }> = await prisma.auditLog.findMany({
      where: cursorId !== null ? { id: { gt: cursorId } } : undefined,
      orderBy: { id: "asc" },
      take,
      select: {
        id: true,
        actorUserId: true,
        action: true,
        targetEntity: true,
        targetId: true,
        clientIp: true,
        sanitizedDiff: true,
        recordHash: true,
        prevRecordHash: true,
        createdAt: true,
      },
    });

    if (batch.length === 0) break;

    for (const current of batch) {
      checkedCount++;

      if (!sha256Hex.test(current.recordHash) || !sha256Hex.test(current.prevRecordHash)) {
        return failResult(current.id.toString(), "Malformed SHA-256 hash format.");
      }

      if (prevRowHash === null) {
        if (current.prevRecordHash !== GENESIS_HASH) {
          return failResult(
            current.id.toString(),
            "Genesis record prevRecordHash mismatch (possible missing first record)."
          );
        }
      } else if (current.prevRecordHash !== prevRowHash) {
        return failResult(current.id.toString(), "Broken prevRecordHash link (missing or tampered predecessor).");
      }

      chainLinkVerifiedCount++;

      // Verify payload hash: new records use deterministic canonicalStringify;
      // legacy <= 1-key records match JSON.stringify directly;
      // legacy > 1-key JSONB records cannot have insertion-order keys reconstructed.
      const canonicalHash = computeAuditHash({
        actorUserId: current.actorUserId,
        action: current.action,
        targetEntity: current.targetEntity,
        targetId: current.targetId,
        clientIp: current.clientIp,
        diffJson: canonicalStringify(current.sanitizedDiff || {}),
        createdAtIso: current.createdAt.toISOString(),
        prevRecordHash: current.prevRecordHash,
      });

      const diffObj =
        current.sanitizedDiff && typeof current.sanitizedDiff === "object" && !Array.isArray(current.sanitizedDiff)
          ? (current.sanitizedDiff as Record<string, unknown>)
          : null;

      if (canonicalHash === current.recordHash) {
        payloadVerifiedCount++;
      } else if (diffObj && Object.keys(diffObj).length <= 1) {
        const legacyHash = computeAuditHash({
          actorUserId: current.actorUserId,
          action: current.action,
          targetEntity: current.targetEntity,
          targetId: current.targetId,
          clientIp: current.clientIp,
          diffJson: JSON.stringify(diffObj),
          createdAtIso: current.createdAt.toISOString(),
          prevRecordHash: current.prevRecordHash,
        });
        if (legacyHash !== current.recordHash) {
          return failResult(current.id.toString(), "Record payload hash mismatch (tampered record).");
        }
        payloadVerifiedCount++;
      } else {
        legacyPayloadUnverifiableCount++;
      }

      prevRowHash = current.recordHash;
      cursorId = current.id;
    }

    if (batch.length < take) break;
  }

  const isFullHistory = checkedCount === totalRecords;
  const chainLinkageVerified = chainLinkVerifiedCount === checkedCount;
  const payloadIntegrityVerified = legacyPayloadUnverifiableCount === 0 && payloadVerifiedCount === checkedCount;

  return {
    verified: isFullHistory && chainLinkageVerified && payloadIntegrityVerified,
    chainLinkageVerified,
    payloadIntegrityVerified,
    isFullHistory,
    totalRecords,
    checkedCount,
    chainLinkVerifiedCount,
    payloadVerifiedCount,
    legacyPayloadUnverifiableCount,
    brokenAtId: null,
    reason:
      legacyPayloadUnverifiableCount > 0
        ? `${legacyPayloadUnverifiableCount} legacy multi-key JSONB record(s) have verified chain linkage but unverifiable original insertion-order payload hashes.`
        : null,
  };
}
