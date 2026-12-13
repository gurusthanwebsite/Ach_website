export const SESSION_COOKIE_NAME = "gurusthan_session";
export const ADMIN_SESSION_COOKIE_NAME = "gurusthan_admin_session";

export const USER_ROLES = {
  ADMIN: "ADMIN",
  LEAD: "LEAD",
  SUPPORTER: "SUPPORTER",
} as const;

export const EVENT_CATEGORIES = [
  "MEDITATION",
  "RETREAT",
  "ANNADANAM",
  "GIRIVALAM",
  "DISCOURSE",
  "SEVA",
] as const;

export const LEADER_ROLE_LABELS = {
  SANCTUARY_LEAD: "Leader",
  AREA_COORDINATOR: "Sub-Leader",
  SUB_LEADER: "Sub-Leader",
} as const;
