export type UserRoleCode = "ADMIN" | "LEAD" | "SUPPORTER";

export interface ApiResponse<T = unknown> {
  success: boolean;
  error?: string;
  message?: string;
  data?: T;
}

export interface AuthSessionPayload {
  userId: string;
  phoneE164: string;
  roles: string[];
  exp: number;
}
