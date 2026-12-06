import { SESSION_COOKIE_NAME } from "@gurusthan/shared";

/**
 * Phase 1 workspace bootstrap placeholder for @gurusthan/api.
 * API routes will be migrated here in subsequent phases.
 */
export function getApiHealthMetadata() {
  return {
    service: "@gurusthan/api",
    sessionCookie: SESSION_COOKIE_NAME,
    status: "scaffolded",
  };
}
