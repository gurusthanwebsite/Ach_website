import crypto from "crypto";
import "../config/env";
export { rupeesToPaisa, paisaToRupees, formatINR, formatPaisaINR } from "@gurusthan/shared";

export function resolveEncryptionKey(rawOverride?: string): Buffer {
  const raw = rawOverride !== undefined ? rawOverride : process.env.FINANCIAL_ENCRYPTION_KEY;
  if (!raw || !raw.trim()) {
    throw new Error("[FATAL] FINANCIAL_ENCRYPTION_KEY is required.");
  }
  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, "hex");
  }
  return crypto.createHash("sha256").update(raw).digest();
}

const ENCRYPTION_KEY = resolveEncryptionKey();

/**
 * Creates a deterministic blind index hash for PAN to enable duplicate lookup without storing plaintext.
 */
export function hashPanBlindIndex(pan: string, keyOverride?: Buffer): string {
  const normalized = pan.trim().toUpperCase();
  return crypto.createHmac("sha256", keyOverride || ENCRYPTION_KEY).update(normalized).digest("hex");
}

/**
 * Encrypts sensitive PAN using AES-256-GCM.
 */
export function encryptPan(
  pan: string,
  keyOverride?: Buffer
): { encrypted: string; lastFour: string; blindIndex: string } {
  const key = keyOverride || ENCRYPTION_KEY;
  const normalized = pan.trim().toUpperCase();
  const lastFour = normalized.slice(-4);
  const blindIndex = hashPanBlindIndex(normalized, key);

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  let encrypted = cipher.update(normalized, "utf8", "hex");
  encrypted += cipher.final("hex");
  const authTag = cipher.getAuthTag().toString("hex");

  return {
    encrypted: `${iv.toString("hex")}:${authTag}:${encrypted}`,
    lastFour,
    blindIndex,
  };
}

/**
 * Decrypts AES-256-GCM encrypted PAN payload (`iv:authTag:ciphertext`).
 */
export function decryptPan(encryptedPayload: string, keyOverride?: Buffer): string {
  const key = keyOverride || ENCRYPTION_KEY;
  const parts = encryptedPayload.split(":");
  if (parts.length !== 3) {
    throw new Error("Invalid encrypted PAN payload format.");
  }
  const [ivHex, authTagHex, ciphertextHex] = parts;
  const iv = Buffer.from(ivHex, "hex");
  const authTag = Buffer.from(authTagHex, "hex");
  if (iv.length !== 12 || authTag.length !== 16) {
    throw new Error("Invalid AES-256-GCM IV or authentication tag.");
  }
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);
  let decrypted = decipher.update(ciphertextHex, "hex", "utf8");
  decrypted += decipher.final("utf8");
  return decrypted;
}

/**
 * Returns Indian Financial Year label (April 1 - March 31), e.g. "2026-27".
 */
export function getIndianFinancialYear(date = new Date()): string {
  const year = date.getFullYear();
  const month = date.getMonth(); // 0 = Jan, 3 = April
  const startYear = month >= 3 ? year : year - 1;
  const endShort = String((startYear + 1) % 100).padStart(2, "0");
  return `${startYear}-${endShort}`;
}

/**
 * Generates an institutional FY-wise receipt number: e.g. GST/2026-27/0001
 */
export function generateReceiptNumber(sequenceNumber?: number, date = new Date()): string {
  const fy = getIndianFinancialYear(date);
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  const seq = sequenceNumber !== undefined ? String(sequenceNumber).padStart(4, "0") : String(randomSuffix);
  return `GST/${fy}/${seq}`;
}

/**
 * Issues the next sequential FY-wise receipt number (GST/2026-27/0001) safely inside a Prisma transaction.
 */
export async function issueNextFyReceiptNumber(
  tx: {
    $executeRaw: (query: TemplateStringsArray, ...values: unknown[]) => Promise<unknown>;
    donationReceipt: {
      findMany: (args: { where: { receiptNumber: { startsWith: string } }; select: { receiptNumber: true } }) => Promise<{ receiptNumber: string }[]>;
    };
  },
  date = new Date()
): Promise<string> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(884210)`;
  const fy = getIndianFinancialYear(date);
  const prefix = `GST/${fy}/`;
  const existing = await tx.donationReceipt.findMany({
    where: { receiptNumber: { startsWith: prefix } },
    select: { receiptNumber: true },
  });
  let maxSeq = 0;
  for (const row of existing) {
    const tail = row.receiptNumber.slice(prefix.length);
    const parsed = parseInt(tail, 10);
    if (!isNaN(parsed) && parsed > maxSeq) maxSeq = parsed;
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, "0")}`;
}
