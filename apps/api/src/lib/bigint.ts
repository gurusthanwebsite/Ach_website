/**
 * Recursively converts BigInt fields to strings for safe JSON serialization.
 */
export function sanitizeBigInt<T>(obj: T): T {
  if (obj === null || obj === undefined) return obj;

  if (typeof obj === "bigint") {
    return obj.toString() as unknown as T;
  }

  if (Array.isArray(obj)) {
    return obj.map(sanitizeBigInt) as unknown as T;
  }

  if (typeof obj === "object" && !(obj instanceof Date)) {
    const copy: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj)) {
      copy[key] = sanitizeBigInt(value);
    }
    return copy as T;
  }

  return obj;
}
