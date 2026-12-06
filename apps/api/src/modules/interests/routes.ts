import type { FastifyInstance } from "fastify";
import { prisma } from "../../lib/prisma";

export async function interestsRoutes(app: FastifyInstance) {
  app.get("/api/interests", async (_request, reply) => {
    try {
      const categories = await prisma.interestCategory.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          displayName: true,
          description: true,
          sortOrder: true,
        },
      });

      return reply.send({ success: true, categories });
    } catch (err: unknown) {
      const error = err as Error;
      console.error("[INTERESTS-GET-ERROR]", error);
      return reply.code(500).send({ success: false, error: "Failed to load interest categories" });
    }
  });
}
