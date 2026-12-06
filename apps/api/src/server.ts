import { env } from "./config/env";
import { buildApp } from "./app";
import { prisma } from "./lib/prisma";

async function start() {
  const app = await buildApp();

  const shutdown = async (signal: string) => {
    app.log.info({ signal }, "Received shutdown signal, closing Fastify and Prisma...");
    try {
      await app.close();
      await prisma.$disconnect();
      process.exit(0);
    } catch (err) {
      app.log.error({ err }, "Error during graceful shutdown");
      process.exit(1);
    }
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));

  try {
    await app.listen({ port: env.port, host: env.host });
    app.log.info({ port: env.port, host: env.host }, "Gurusthan Connect API server listening");
  } catch (err) {
    app.log.error({ err }, "Failed to start API server");
    process.exit(1);
  }
}

void start();
