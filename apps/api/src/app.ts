import Fastify from "fastify";
import { env } from "./config/env";
import { registerSecurityPlugins } from "./plugins/security";
import { registerAllRoutes } from "./routes";
import { prisma } from "./lib/prisma";
import { SESSION_COOKIE_NAME, ADMIN_SESSION_COOKIE_NAME, getCurrentSession, clearSessionCookie } from "./lib/session";

export async function buildApp() {
  const app = Fastify({
    logger: {
      level: env.logLevel,
    },
    trustProxy: true,
  });

  await registerSecurityPlugins(app);

  // Enforce DB-backed session revocation for all routes when `sid` is present
  app.addHook("onRequest", async (request, reply) => {
    for (const [scope, cookieName] of [
      ["admin", ADMIN_SESSION_COOKIE_NAME],
      ["user", SESSION_COOKIE_NAME],
    ] as const) {
      const session = getCurrentSession(request, scope);
      if (session?.sid) {
        const dbSession = await prisma.userSession.findUnique({
          where: { id: session.sid },
          select: { revokedAt: true, expiresAt: true },
        });
        if (!dbSession || dbSession.revokedAt !== null || dbSession.expiresAt <= new Date()) {
          if (request.cookies) {
            delete request.cookies[cookieName];
          }
          clearSessionCookie(reply, scope);
        }
      }
    }
  });

  app.setErrorHandler((error, request, reply) => {
    const statusCode = (error as { statusCode?: number }).statusCode || 500;
    request.log.error({ err: error, url: request.url, method: request.method }, "Unhandled API error");
    if (statusCode >= 500 && env.isProd) {
      return reply.code(500).send({ success: false, error: "Internal server error." });
    }
    return reply.code(statusCode).send({
      success: false,
      error: error instanceof Error ? error.message : "Request failed.",
    });
  });

  // Health check endpoint (for Railway & local monitoring)
  app.get("/health", async (_request, reply) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      return reply.send({
        ok: true,
        service: "@gurusthan/api",
        db: "connected",
        uptimeSeconds: Math.round(process.uptime()),
      });
    } catch (err) {
      app.log.error({ err }, "Health check database probe failed");
      return reply.code(503).send({
        ok: false,
        service: "@gurusthan/api",
        db: "disconnected",
      });
    }
  });

  await registerAllRoutes(app);

  return app;
}
