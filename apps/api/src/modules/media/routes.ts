import crypto from "crypto";
import type { FastifyInstance } from "fastify";
import { getCurrentSession } from "../../lib/session";

const ALLOWED_FOLDERS = new Set(["gurusthan/supporters", "gurusthan/supporter-audio"]);

/**
 * Generates a short-lived Cloudinary signed-upload signature for authenticated users.
 */
export async function mediaRoutes(app: FastifyInstance) {
  app.post(
    "/api/media/signature",
    {
      config: {
        rateLimit: {
          max: 20,
          timeWindow: "10 minutes",
        },
      },
    },
    async (request, reply) => {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required" });
      }

      const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
      const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
      const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

      if (!cloudName || !apiKey || !apiSecret) {
        return reply.code(503).send({
          success: false,
          error: "Media upload service is not configured yet. Please contact the administrator.",
        });
      }

      const body = (request.body || {}) as { folder?: string };
      const folder = body.folder?.trim() || "gurusthan/supporters";
      if (!ALLOWED_FOLDERS.has(folder)) {
        return reply.code(400).send({ success: false, error: "Invalid upload folder" });
      }

      const timestamp = Math.floor(Date.now() / 1000);
      const isAudio = folder === "gurusthan/supporter-audio";
      const resourceType = isAudio ? "video" : "image";
      const transformation = isAudio ? undefined : "c_fill,g_face,h_400,w_400,q_auto,f_auto";

      // Cloudinary signature: parameters sorted alphabetically, joined with &, followed by api_secret
      const paramsToSign = transformation
        ? `folder=${folder}&timestamp=${timestamp}&transformation=${transformation}`
        : `folder=${folder}&timestamp=${timestamp}`;
      const signature = crypto.createHash("sha1").update(`${paramsToSign}${apiSecret}`).digest("hex");

      return reply.send({
        success: true,
        cloudName,
        apiKey,
        timestamp,
        signature,
        folder,
        resourceType,
        ...(transformation ? { transformation } : {}),
      });
    }
  );
}
