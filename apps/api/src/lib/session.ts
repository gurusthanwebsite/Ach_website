import type { FastifyReply, FastifyRequest } from "fastify";
import { SESSION_COOKIE_NAME, ADMIN_SESSION_COOKIE_NAME } from "@gurusthan/shared";
import { signSessionPayload, verifySessionToken } from "./crypto";
import { prisma } from "./prisma";
import { env } from "../config/env";

export { SESSION_COOKIE_NAME, ADMIN_SESSION_COOKIE_NAME };
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface AuthSession {
  sid?: string;
  userId: string;
  phoneE164: string;
  roles: string[];
  exp: number;
}

/**
 * Creates and sets an HTTP-only secure cookie for the authenticated user session.
 */
export function createSessionCookie(
  reply: FastifyReply,
  userId: string,
  phoneE164: string,
  roles: string[] = [],
  sid?: string,
  cookieName: string = SESSION_COOKIE_NAME
): string {
  const exp = Date.now() + SESSION_MAX_AGE_SECONDS * 1000;
  const session: AuthSession = { ...(sid ? { sid } : {}), userId, phoneE164, roles, exp };
  const token = signSessionPayload(JSON.stringify(session));

  const isProductionTls = env.isProd;

  reply.setCookie(cookieName, token, {
    httpOnly: true,
    secure: isProductionTls,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
    ...(env.cookieDomain ? { domain: env.cookieDomain } : {}),
  });

  return token;
}

/**
 * Persists a revocable UserSession row in PostgreSQL and sets the signed session cookie.
 */
export async function createDbSessionCookie(
  reply: FastifyReply,
  userId: string,
  phoneE164: string,
  roles: string[] = [],
  meta?: { ipAddress?: string | null; userAgent?: string | null; cookieName?: string }
): Promise<{ token: string; sessionId: string }> {
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000);
  const dbSession = await prisma.userSession.create({
    data: {
      userId,
      ipAddress: meta?.ipAddress || null,
      userAgent: meta?.userAgent ? meta.userAgent.slice(0, 500) : null,
      expiresAt,
    },
  });
  const token = createSessionCookie(
    reply,
    userId,
    phoneE164,
    roles,
    dbSession.id,
    meta?.cookieName || SESSION_COOKIE_NAME
  );
  return { token, sessionId: dbSession.id };
}

/**
 * Clears the session cookie(s) on logout.
 */
export function clearSessionCookie(reply: FastifyReply, scope: "admin" | "user" | "all" = "user"): void {
  const opts = {
    path: "/",
    ...(env.cookieDomain ? { domain: env.cookieDomain } : {}),
  };
  if (scope === "admin") {
    reply.clearCookie(ADMIN_SESSION_COOKIE_NAME, opts);
    return;
  }
  if (scope === "all") {
    reply.clearCookie(SESSION_COOKIE_NAME, opts);
    reply.clearCookie(ADMIN_SESSION_COOKIE_NAME, opts);
    return;
  }
  reply.clearCookie(SESSION_COOKIE_NAME, opts);
}

function isAdminEndpoint(request: FastifyRequest): boolean {
  const url = request.url || "";
  if (url.startsWith("/api/admin")) return true;
  if (
    url.startsWith("/api/events") &&
    ["POST", "PATCH", "DELETE"].includes(request.method) &&
    !url.includes("/register") &&
    !url.includes("/volunteer") &&
    !url.includes("/cancel") &&
    !url.includes("/notifications")
  ) {
    return true;
  }
  return false;
}

/**
 * Retrieves and verifies the currently authenticated user from the appropriate session cookie.
 */
export function getCurrentSession(
  request: FastifyRequest,
  preferScope?: "admin" | "user"
): AuthSession | null {
  try {
    const adminToken = request.cookies?.[ADMIN_SESSION_COOKIE_NAME];
    const userToken = request.cookies?.[SESSION_COOKIE_NAME];

    let token: string | undefined;
    if (preferScope === "admin") {
      token = adminToken;
    } else if (preferScope === "user") {
      token = userToken;
    } else if (isAdminEndpoint(request)) {
      token = adminToken || userToken;
    } else {
      token = userToken || adminToken;
    }

    if (!token) return null;

    const session = verifySessionToken<AuthSession>(token);
    if (!session) return null;

    return session;
  } catch {
    return null;
  }
}

/**
 * Retrieves the currently authenticated user account and associated roles from database.
 */
export async function getCurrentUser(
  request: FastifyRequest,
  preferScope?: "admin" | "user"
) {
  const session = getCurrentSession(request, preferScope);
  if (!session) return null;

  const user = await prisma.userAccount.findUnique({
    where: { id: session.userId, isActive: true },
    include: {
      userRoles: {
        include: { role: true },
      },
      phoneAssociations: {
        where: { isActive: true },
      },
      supporterAccesses: {
        where: { isActive: true },
        include: {
          supporter: {
            include: {
              interests: {
                where: { status: "ACTIVE" },
                include: { category: true },
              },
            },
          },
        },
      },
    },
  });

  if (!user || user.deletedAt) return null;
  return user;
}
