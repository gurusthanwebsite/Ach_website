const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function main() {
  const tables = await prisma.$queryRawUnsafe(`
    SELECT table_name 
    FROM information_schema.tables 
    WHERE table_schema = 'public' 
    ORDER BY table_name
  `);
  console.log("Current PostgreSQL Tables:");
  tables.forEach(t => console.log(" -", t.table_name));

  const enums = await prisma.$queryRawUnsafe(`
    SELECT typname 
    FROM pg_type 
    WHERE typnamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public') 
      AND typtype = 'e'
    ORDER BY typname
  `);
  console.log("\nCurrent PostgreSQL Enums:");
  enums.forEach(e => console.log(" -", e.typname));
}

main().catch(console.error).finally(() => prisma.$disconnect());
