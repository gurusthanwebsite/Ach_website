import type { FastifyReply, FastifyRequest } from "fastify";
import { getCurrentSession, type AuthSession } from "../lib/session";
import { prisma } from "../lib/prisma";

declare module "fastify" {
  interface FastifyRequest {
    authSession?: AuthSession;
    userRoles?: string[];
  }
}

export function getClientIp(request: FastifyRequest): string {
  const fwd = request.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.trim()) {
    return fwd.split(",")[0].trim().slice(0, 45);
  }
  return (request.ip || "127.0.0.1").slice(0, 45);
}

export function getUserAgent(request: FastifyRequest): string {
  return (request.headers["user-agent"] || "unknown").toString().slice(0, 255);
}

export async function requireAuth(request: FastifyRequest, reply: FastifyReply) {
  const session = getCurrentSession(request);
  if (!session) {
    return reply.code(401).send({ success: false, error: "Authentication required" });
  }
  request.authSession = session;
}

export function requireRoles(allowedRoles: string[], errorMessage = "Access denied.") {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const session = getCurrentSession(request);
    if (!session) {
      return reply.code(401).send({ success: false, error: "Authentication required" });
    }

    const user = await prisma.userAccount.findUnique({
      where: { id: session.userId, isActive: true },
      include: { userRoles: true },
    });

    const roles = user?.userRoles.map((r) => r.roleId) || [];
    const hasAccess = allowedRoles.some((r) => roles.includes(r));
    if (!hasAccess) {
      return reply.code(403).send({ success: false, error: errorMessage });
    }

    request.authSession = session;
    request.userRoles = roles;
  };
}
