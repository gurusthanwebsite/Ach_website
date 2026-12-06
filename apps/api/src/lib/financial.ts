import crypto from "crypto";
export { rupeesToPaisa, paisaToRupees, formatINR, formatPaisaINR } from "@gurusthan/shared";

const ENCRYPTION_KEY =
  process.env.FINANCIAL_ENCRYPTION_KEY ||
  crypto.createHash("sha256").update("gurusthan_sacred_financial_key_v1").digest();

/**
 * Creates a deterministic blind index hash for PAN to enable duplicate lookup without storing plaintext.
 */
export function hashPanBlindIndex(pan: string): string {
  const normalized = pan.trim().toUpperCase();
  return crypto.createHmac("sha256", ENCRYPTION_KEY).update(normalized).digest("hex");
}

/**
 * Encrypts sensitive PAN using AES-256-GCM.
 */
export function encryptPan(pan: string): { encrypted: string; lastFour: string; blindIndex: string } {
  const normalized = pan.trim().toUpperCase();
  const lastFour = normalized.slice(-4);
  const blindIndex = hashPanBlindIndex(normalized);

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", ENCRYPTION_KEY, iv);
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
 * Generates an institutional receipt number: e.g. REC-202611-0042
 */
export function generateReceiptNumber(sequenceNumber?: number): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  const seq = sequenceNumber !== undefined ? String(sequenceNumber).padStart(4, "0") : randomSuffix;
  return `REC-${year}${month}-${seq}`;
}
