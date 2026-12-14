import crypto from "crypto";
import "../config/env";

function requireEnvSecret(name: "OTP_PEPPER_V1" | "SESSION_SECRET"): string {
  const val = process.env[name]?.trim();
  if (!val) {
    throw new Error(`[FATAL] ${name} environment variable is required.`);
  }
  return val;
}

const PEPPER_KEY_V1 = requireEnvSecret("OTP_PEPPER_V1");
const SESSION_SECRET = requireEnvSecret("SESSION_SECRET");

/**
 * Generates a cryptographically secure 6-digit numeric OTP code.
 */
export function generateNumericOtp(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

/**
 * Generates a random cryptographic salt.
 */
export function generateSalt(length = 16): string {
  return crypto.randomBytes(length).toString("hex");
}

/**
 * Computes HMAC-SHA256 of the candidate OTP code with the salt and pepper key.
 */
export function computeOtpHmac(otp: string, salt: string, pepperKeyId = "v1"): string {
  // Currently supports v1; easily extensible to multi-version key rings
  const pepper = pepperKeyId === "v1" ? PEPPER_KEY_V1 : PEPPER_KEY_V1;
  return crypto
    .createHmac("sha256", pepper)
    .update(`${otp}:${salt}`)
    .digest("hex");
}

/**
 * Performs a constant-time comparison of two hexadecimal HMAC strings.
 * Prevents timing side-channel attacks.
 */
export function timingSafeEqualHmac(storedHmacHex: string, candidateHmacHex: string): boolean {
  if (storedHmacHex.length !== candidateHmacHex.length) {
    return false;
  }
  const storedBuf = Buffer.from(storedHmacHex, "hex");
  const candidateBuf = Buffer.from(candidateHmacHex, "hex");
  if (storedBuf.length !== candidateBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(storedBuf, candidateBuf);
}

/**
 * Signs a session payload with HMAC-SHA256.
 */
export function signSessionPayload(payloadJson: string): string {
  const hmac = crypto.createHmac("sha256", SESSION_SECRET).update(payloadJson).digest("hex");
  const encodedPayload = Buffer.from(payloadJson).toString("base64url");
  return `${encodedPayload}.${hmac}`;
}

/**
 * Verifies and decodes a signed session token. Returns null if tampered or expired.
 */
export function verifySessionToken<T>(token: string): T | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [encodedPayload, expectedHmac] = parts;
    const payloadJson = Buffer.from(encodedPayload, "base64url").toString("utf8");
    const actualHmac = crypto.createHmac("sha256", SESSION_SECRET).update(payloadJson).digest("hex");

    if (!timingSafeEqualHmac(actualHmac, expectedHmac)) {
      return null;
    }

    const payload = JSON.parse(payloadJson);
    if (payload.exp && Date.now() > payload.exp) {
      return null; // Expired session
    }
    return payload as T;
  } catch {
    return null;
  }
}

/**
 * Hashes an administrator password using scrypt with a random 16-byte salt.
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derivedKey = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derivedKey}`;
}

/**
 * Verifies a plaintext password against a stored scrypt `salt:hash` string.
 */
export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, "hex");
  if (derivedBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, expectedBuf);
}
