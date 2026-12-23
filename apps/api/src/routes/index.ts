import type { FastifyInstance } from "fastify";
import { authRoutes } from "../modules/auth/routes";
import { supporterRoutes } from "../modules/supporters/routes";
import { interestsRoutes } from "../modules/interests/routes";
import { leaderRoutes } from "../modules/leaders/routes";
import { donationRoutes } from "../modules/donations/routes";
import { eventRoutes } from "../modules/events/routes";
import { mediaRoutes } from "../modules/media/routes";
import { adminCoreRoutes } from "../modules/admin/core.routes";
import { adminLeaderRoutes } from "../modules/admin/leaders.routes";
import { adminDonationRoutes } from "../modules/admin/donations.routes";
import { adminEventRoutes } from "../modules/admin/events.routes";
import { adminExpenseRoutes } from "../modules/admin/expenses.routes";

export async function registerAllRoutes(app: FastifyInstance) {
  await app.register(authRoutes);
  await app.register(supporterRoutes);
  await app.register(interestsRoutes);
  await app.register(leaderRoutes);
  await app.register(donationRoutes);
  await app.register(eventRoutes);
  await app.register(mediaRoutes);
  await app.register(adminCoreRoutes);
  await app.register(adminLeaderRoutes);
  await app.register(adminDonationRoutes);
  await app.register(adminEventRoutes);
  await app.register(adminExpenseRoutes);
}
