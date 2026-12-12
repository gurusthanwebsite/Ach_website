import crypto from "crypto";
export { rupeesToPaisa, paisaToRupees, formatINR, formatPaisaINR } from "@gurusthan/shared";

export function resolveEncryptionKey(rawOverride?: string): Buffer {
  const raw = rawOverride !== undefined ? rawOverride : process.env.FINANCIAL_ENCRYPTION_KEY;
  if (!raw || !raw.trim()) {
    if (process.env.NODE_ENV === "production" || rawOverride !== undefined) {
      throw new Error("[FATAL] FINANCIAL_ENCRYPTION_KEY is required.");
    }
    return crypto.createHash("sha256").update("gurusthan_sacred_financial_key_v1").digest();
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
