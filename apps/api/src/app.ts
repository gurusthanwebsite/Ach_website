import Fastify from "fastify";
import { env } from "./config/env";
import { registerSecurityPlugins } from "./plugins/security";
import { registerAllRoutes } from "./routes";
import { prisma } from "./lib/prisma";

export async function buildApp() {
  const app = Fastify({
    logger: {
      level: env.logLevel,
    },
    trustProxy: true,
  });

  await registerSecurityPlugins(app);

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
