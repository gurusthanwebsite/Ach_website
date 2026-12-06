import { formatINR } from "@gurusthan/shared";

/**
 * Phase 1 workspace bootstrap placeholder for @gurusthan/web.
 * Next.js pages and components will be migrated here in later phases.
 */
export function formatSampleCurrency(amount: number): string {
  return formatINR(amount);
}
