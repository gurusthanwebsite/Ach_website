import { cookies } from "next/headers";
import { signSessionPayload, verifySessionToken } from "./crypto";
import { prisma } from "./prisma";

export const SESSION_COOKIE_NAME = "gurusthan_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface AuthSession {
  userId: string;
  phoneE164: string;
  roles: string[];
  exp: number;
}

/**
 * Creates and sets an HTTP-only secure cookie for the authenticated user session.
 */
export async function createSessionCookie(userId: string, phoneE164: string, roles: string[] = []): Promise<string> {
  const cookieStore = await cookies();
  const exp = Date.now() + SESSION_MAX_AGE_SECONDS * 1000;
  const session: AuthSession = { userId, phoneE164, roles, exp };
  const token = signSessionPayload(JSON.stringify(session));

  const isProductionTls = process.env.NODE_ENV === "production" && process.env.ALLOW_HTTP_COOKIE !== "true";

  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProductionTls,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });

  return token;
}

/**
 * Clears the session cookie on logout.
 */
export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

/**
 * Retrieves and verifies the currently authenticated user from the session cookie.
 */
export async function getCurrentSession(): Promise<AuthSession | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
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
export async function getCurrentUser() {
  const session = await getCurrentSession();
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
