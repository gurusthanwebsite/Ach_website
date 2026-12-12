/**
 * Gurusthan initial data seed (idempotent).
 *
 * Creates, only if missing:
 *  - ADMIN / LEAD / SUPPORTER roles
 *  - Seva interest categories
 *  - The dedicated administrator account (email from ADMIN_SEED_EMAIL,
 *    default admin@gurusthan.org) with the ADMIN role.
 *
 * The admin password is read from ADMIN_SEED_PASSWORD (set it in the
 * hosting environment variables, never in code). If the admin account
 * already exists, its password is left unchanged unless
 * ADMIN_SEED_RESET_PASSWORD=true is also set.
 *
 * Safe to run on every deploy: existing rows are not duplicated.
 */
const crypto = require("crypto");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient({
  datasources: {
    db: { url: process.env.DIRECT_URL || process.env.DATABASE_URL },
  },
});

const ROLES = [
  { id: "ADMIN", name: "Administrator", description: "Full sanctuary administration access.", isSystem: true },
  { id: "LEAD", name: "Leader", description: "Appointed leader with scoped network and event access.", isSystem: true },
  { id: "SUPPORTER", name: "Supporter", description: "Registered devotee / supporter account.", isSystem: true },
];

const INTEREST_CATEGORIES = [
  { id: "ANNADANAM", displayName: "Guruprasadam & Annadanam", description: "Sacred daily meals served to sadhus, girivalam pilgrims, and devotees.", sortOrder: 1 },
  { id: "GIRIVALAM_SEVA", displayName: "Girivalam & Pilgrim Seva", description: "Support for pilgrims along the 14km sacred girivalam path.", sortOrder: 2 },
  { id: "MEDITATION_SANCTUARY", displayName: "Meditation Sanctuary & Pyramid", description: "Upkeep of dhyana spaces, pyramid, and anapanasati facilities.", sortOrder: 3 },
  { id: "TEMPLE_CONSTRUCTION", displayName: "Sacred Infrastructure & Sanctuaries", description: "Construction and preservation of sanctums and devotee shelters.", sortOrder: 4 },
  { id: "VOLUNTEER_SEVA", displayName: "Volunteer Seva", description: "Volunteering for events, registrations, and sanctuary seva activities.", sortOrder: 5 },
  { id: "GENERAL_DONATION", displayName: "General Ashram Seva (Sankalpa)", description: "General support used where the need is greatest.", sortOrder: 6 },
];

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derivedKey = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derivedKey}`;
}

async function main() {
  for (const role of ROLES) {
    await prisma.role.upsert({
      where: { id: role.id },
      update: {},
      create: role,
    });
  }
  console.log(`[seed] Roles ready: ${ROLES.map((r) => r.id).join(", ")}`);

  for (const category of INTEREST_CATEGORIES) {
    await prisma.interestCategory.upsert({
      where: { id: category.id },
      update: {},
      create: { ...category, isActive: true },
    });
  }
  console.log(`[seed] Interest categories ready: ${INTEREST_CATEGORIES.length}`);

  const adminEmail = (process.env.ADMIN_SEED_EMAIL || "admin@gurusthan.org").trim().toLowerCase();
  const adminPassword = process.env.ADMIN_SEED_PASSWORD || "";
  const resetPassword = process.env.ADMIN_SEED_RESET_PASSWORD === "true";

  let adminUser = await prisma.userAccount.findUnique({
    where: { emailNormalized: adminEmail },
    include: { userRoles: true },
  });

  if (!adminUser) {
    if (!adminPassword || adminPassword.length < 12) {
      console.warn(
        "[seed] ADMIN_SEED_PASSWORD is not set (or shorter than 12 characters); " +
          `skipping creation of admin account ${adminEmail}. ` +
          "Set ADMIN_SEED_PASSWORD in the environment and redeploy to create it."
      );
      return;
    }
    adminUser = await prisma.userAccount.create({
      data: {
        email: adminEmail,
        emailNormalized: adminEmail,
        passwordHash: hashPassword(adminPassword),
        isActive: true,
        userRoles: { create: { roleId: "ADMIN" } },
      },
      include: { userRoles: true },
    });
    console.log(`[seed] Created administrator account: ${adminEmail}`);
  } else {
    const data = { isActive: true, deletedAt: null };
    if (resetPassword) {
      if (!adminPassword || adminPassword.length < 12) {
        console.warn("[seed] ADMIN_SEED_RESET_PASSWORD=true but ADMIN_SEED_PASSWORD is missing/too short; password unchanged.");
      } else {
        data.passwordHash = hashPassword(adminPassword);
        data.failedAuthCount = 0;
        data.lockedUntil = null;
        console.log(`[seed] Reset administrator password for: ${adminEmail}`);
      }
    }
    adminUser = await prisma.userAccount.update({
      where: { id: adminUser.id },
      data,
      include: { userRoles: true },
    });
    if (!adminUser.userRoles.some((r) => r.roleId === "ADMIN")) {
      await prisma.userRole.create({ data: { userId: adminUser.id, roleId: "ADMIN" } });
      console.log(`[seed] Granted ADMIN role to: ${adminEmail}`);
    } else {
      console.log(`[seed] Administrator account already exists: ${adminEmail}`);
    }
  }
}

main()
  .catch((err) => {
    console.error("[seed] Failed:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
