import type { FastifyReply, FastifyRequest } from "fastify";
import { SESSION_COOKIE_NAME } from "@gurusthan/shared";
import { signSessionPayload, verifySessionToken } from "./crypto";
import { prisma } from "./prisma";
import { env } from "../config/env";

export { SESSION_COOKIE_NAME };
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
  sid?: string
): string {
  const exp = Date.now() + SESSION_MAX_AGE_SECONDS * 1000;
  const session: AuthSession = { ...(sid ? { sid } : {}), userId, phoneE164, roles, exp };
  const token = signSessionPayload(JSON.stringify(session));

  const isProductionTls = env.isProd;

  reply.setCookie(SESSION_COOKIE_NAME, token, {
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
  meta?: { ipAddress?: string | null; userAgent?: string | null }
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
  const token = createSessionCookie(reply, userId, phoneE164, roles, dbSession.id);
  return { token, sessionId: dbSession.id };
}

/**
 * Clears the session cookie on logout.
 */
export function clearSessionCookie(reply: FastifyReply): void {
  reply.clearCookie(SESSION_COOKIE_NAME, {
    path: "/",
    ...(env.cookieDomain ? { domain: env.cookieDomain } : {}),
  });
}

/**
 * Retrieves and verifies the currently authenticated user from the session cookie.
 */
export function getCurrentSession(request: FastifyRequest): AuthSession | null {
  try {
    const token = request.cookies?.[SESSION_COOKIE_NAME];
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
export async function getCurrentUser(request: FastifyRequest) {
  const session = getCurrentSession(request);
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
