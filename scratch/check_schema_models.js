const fs = require("fs");
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function check() {
  const schema = fs.readFileSync("prisma/schema.prisma", "utf8");
  const modelMatches = [...schema.matchAll(/model\s+(\w+)\s*\{([\s\S]*?)\n\}/g)];
  const schemaModels = modelMatches.map(m => {
    const mapMatch = m[2].match(/@@map\("([^"]+)"\)/);
    return {
      modelName: m[1],
      tableName: mapMatch ? mapMatch[1] : m[1]
    };
  });

  const dbTablesRaw = await prisma.$queryRawUnsafe(`
    SELECT table_name, table_type
    FROM information_schema.tables 
    WHERE table_schema = 'public' 
    ORDER BY table_name;
  `);

  console.log("=== DB TABLES IN PUBLIC SCHEMA (" + dbTablesRaw.length + ") ===");
  dbTablesRaw.forEach(t => console.log(` - ${t.table_name} (${t.table_type})`));

  console.log("\n=== PRISMA SCHEMA MODELS (" + schemaModels.length + ") ===");
  const phase9Tables = ['events', 'event_registrations', 'event_volunteers', 'seva_activities', 'event_notification_logs'];
  const prePhase9Models = schemaModels.filter(m => !phase9Tables.includes(m.tableName));
  console.log("Pre-Phase 9 Models in Schema:", prePhase9Models.length);
  prePhase9Models.forEach(m => console.log(` - ${m.modelName} => ${m.tableName}`));

  console.log("\n=== COMPARING PRE-PHASE 9 SCHEMA VS DB ===");
  const dbTableNames = dbTablesRaw.map(t => t.table_name);
  const missingInDb = prePhase9Models.filter(m => !dbTableNames.includes(m.tableName));
  const extraInDb = dbTablesRaw.filter(t => !schemaModels.map(m => m.tableName).includes(t.table_name));

  console.log("In Schema but NOT in DB:", missingInDb);
  console.log("In DB but NOT in Schema:", extraInDb);
}

check().catch(console.error).finally(() => prisma.$disconnect());
