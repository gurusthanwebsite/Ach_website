import crypto from "crypto";

const ENCRYPTION_KEY =
  process.env.FINANCIAL_ENCRYPTION_KEY ||
  crypto.createHash("sha256").update("gurusthan_sacred_financial_key_v1").digest();

/**
 * Converts amount in rupees to integer paisa (1 INR = 100 Paisa).
 */
export function rupeesToPaisa(rupees: number): bigint {
  return BigInt(Math.round(rupees * 100));
}

/**
 * Converts paisa (bigint or number) to float rupees.
 */
export function paisaToRupees(paisa: bigint | number): number {
  return Number(paisa) / 100;
}

/**
 * Formats rupees into standard Indian numbering format (e.g., ₹1,25,000.00).
 */
export function formatINR(rupees: number | bigint): string {
  const num = typeof rupees === "bigint" ? Number(rupees) : rupees;
  if (isNaN(num)) return "₹0.00";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(num);
}

/**
 * Formats integer paisa (1 INR = 100 Paisa) into standard Indian numbering format.
 */
export function formatPaisaINR(paisa: number | bigint): string {
  const num = typeof paisa === "bigint" ? Number(paisa) : paisa;
  if (isNaN(num)) return "₹0.00";
  return formatINR(num / 100);
}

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
