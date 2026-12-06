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
