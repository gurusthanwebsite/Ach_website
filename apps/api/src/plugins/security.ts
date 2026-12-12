import type { FastifyInstance } from "fastify";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import { env } from "../config/env";

const STATE_CHANGING_METHODS = new Set(["POST", "PATCH", "PUT", "DELETE"]);

export async function registerSecurityPlugins(app: FastifyInstance) {
  await app.register(helmet, {
    contentSecurityPolicy: false,
  });

  await app.register(cors, {
    origin: (origin, cb) => {
      // Allow server-to-server / same-origin proxy calls with no Origin header
      if (!origin) return cb(null, true);
      if (env.corsOrigins.includes(origin)) {
        return cb(null, true);
      }
      const err = new Error("Forbidden: Origin not permitted.") as Error & { statusCode?: number };
      err.statusCode = 403;
      return cb(err, false);
    },
    credentials: true,
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
  });

  await app.register(cookie);

  await app.register(rateLimit, {
    max: 300,
    timeWindow: "1 minute",
  });

  // Strict Origin / Referer CSRF protection for state-changing requests
  app.addHook("onRequest", async (request, reply) => {
    if (!STATE_CHANGING_METHODS.has(request.method)) return;

    const origin = request.headers.origin;
    if (origin && !env.corsOrigins.includes(origin)) {
      request.log.warn({ origin, url: request.url }, "Blocked cross-origin state-changing request");
      return reply.code(403).send({
        success: false,
        error: "Forbidden: Origin not permitted.",
      });
    }

    if (!origin && request.headers.referer) {
      try {
        const refOrigin = new URL(request.headers.referer).origin;
        if (!env.corsOrigins.includes(refOrigin)) {
          request.log.warn({ refOrigin, url: request.url }, "Blocked untrusted Referer on state-changing request");
          return reply.code(403).send({
            success: false,
            error: "Forbidden: Referer origin not permitted.",
          });
        }
      } catch {
        return reply.code(403).send({
          success: false,
          error: "Forbidden: Malformed Referer header.",
        });
      }
    }
  });
}
