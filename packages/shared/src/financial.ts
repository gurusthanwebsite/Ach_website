/**
 * Pure INR & Paisa currency conversion and formatting helpers.
 * Safe for both browser (apps/web) and Node.js backend (apps/api).
 */

export function rupeesToPaisa(rupees: number): bigint {
  return BigInt(Math.round(rupees * 100));
}

export function paisaToRupees(paisa: bigint | number): number {
  return Number(paisa) / 100;
}

export function formatINR(rupees: number | bigint): string {
  const num = typeof rupees === "bigint" ? Number(rupees) : rupees;
  if (isNaN(num)) return "₹0.00";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatPaisaINR(paisa: number | bigint): string {
  const num = typeof paisa === "bigint" ? Number(paisa) : paisa;
  if (isNaN(num)) return "₹0.00";
  return formatINR(num / 100);
}
