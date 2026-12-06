const crypto = require("crypto");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DIRECT_URL || process.env.DATABASE_URL,
    },
  },
});

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derivedKey = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derivedKey}`;
}

async function main() {
  const adminEmail = "admin@gurusthan.org";
  const adminPassword = "GurusthanAdmin@2026";
  const passwordHash = hashPassword(adminPassword);

  // 1. Ensure dedicated Admin-only UserAccount exists
  let adminUser = await prisma.userAccount.findUnique({
    where: { emailNormalized: adminEmail },
    include: { userRoles: true },
  });

  if (!adminUser) {
    adminUser = await prisma.userAccount.create({
      data: {
        email: adminEmail,
        emailNormalized: adminEmail,
        passwordHash,
        isActive: true,
        userRoles: {
          create: {
            roleId: "ADMIN",
          },
        },
      },
      include: { userRoles: true },
    });
    console.log("Created dedicated Admin account:", adminEmail);
  } else {
    adminUser = await prisma.userAccount.update({
      where: { id: adminUser.id },
      data: {
        email: adminEmail,
        passwordHash,
        isActive: true,
        failedAuthCount: 0,
        lockedUntil: null,
      },
      include: { userRoles: true },
    });
    const hasAdmin = adminUser.userRoles.some((r) => r.roleId === "ADMIN");
    if (!hasAdmin) {
      await prisma.userRole.create({
        data: { userId: adminUser.id, roleId: "ADMIN" },
      });
    }
    console.log("Updated dedicated Admin account:", adminEmail);
  }

  // 2. Remove ADMIN role from regular registered users (+919895634213 and +916301865010)
  const deleted = await prisma.userRole.deleteMany({
    where: {
      roleId: "ADMIN",
      userId: { not: adminUser.id },
    },
  });
  console.log(`Removed ADMIN role from ${deleted.count} regular registered user account(s).`);

  // 3. Verify final state
  const admins = await prisma.userAccount.findMany({
    where: { userRoles: { some: { roleId: "ADMIN" } } },
    include: { userRoles: true, phoneAssociations: true },
  });
  console.log(
    "Current ADMIN accounts:",
    JSON.stringify(
      admins.map((u) => ({
        id: u.id,
        email: u.email,
        roles: u.userRoles.map((r) => r.roleId),
        phones: u.phoneAssociations.map((p) => p.phoneE164),
      })),
      null,
      2
    )
  );
}

main()
  .catch((err) => {
    console.error("Failed:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
