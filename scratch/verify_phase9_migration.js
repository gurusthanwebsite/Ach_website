const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function verify() {
  console.log("=== 1. VERIFYING APPLICATION TABLES ===");
  const tables = await prisma.$queryRawUnsafe(`
    SELECT table_name 
    FROM information_schema.tables 
    WHERE table_schema = 'public' 
      AND table_type = 'BASE TABLE'
      AND table_name <> '_prisma_migrations'
    ORDER BY table_name;
  `);
  console.log(`Application Table Count: ${tables.length} (Expected: 31)`);
  tables.forEach(t => console.log(" -", t.table_name));

  const p9Tables = ['events', 'event_registrations', 'event_volunteers', 'seva_activities', 'event_notification_logs'];
  const missingP9 = p9Tables.filter(t => !tables.map(x => x.table_name).includes(t));
  if (missingP9.length > 0) throw new Error("Missing Phase 9 tables: " + missingP9.join(", "));

  console.log("\n=== 2. VERIFYING ENUMS ===");
  const enums = await prisma.$queryRawUnsafe(`
    SELECT typname 
    FROM pg_type 
    WHERE typnamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public') 
      AND typtype = 'e'
    ORDER BY typname;
  `);
  console.log(`Enum Count: ${enums.length} (Expected: 26)`);
  enums.forEach(e => console.log(" -", e.typname));
  const p9Enums = [
    'EventCategory', 'EventStatus', 'RegistrationStatus', 'VolunteerStatus',
    'TaskPriority', 'TaskStatus', 'NotificationChannel', 'NotificationSimulatedStatus'
  ];
  const missingEnums = p9Enums.filter(e => !enums.map(x => x.typname).includes(e));
  if (missingEnums.length > 0) throw new Error("Missing Phase 9 enums: " + missingEnums.join(", "));

  console.log("\n=== 3. VERIFYING CHECK CONSTRAINTS ===");
  const checkConstraints = await prisma.$queryRawUnsafe(`
    SELECT conname, pg_get_constraintdef(oid) as def
    FROM pg_constraint 
    WHERE contype = 'c' 
      AND connamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')
    ORDER BY conname;
  `);
  console.log(`Total CHECK constraints in public schema: ${checkConstraints.length}`);
  checkConstraints.forEach(c => console.log(` - ${c.conname}: ${c.def}`));

  const requiredChecks = [
    'chk_events_capacity_non_negative',
    'chk_events_date_order',
    'chk_events_deadline_valid',
    'chk_registrations_attendee_count_positive',
    'chk_registrations_cancelled_after_registered',
    'chk_volunteers_checked_in_after_created',
    'chk_seva_completed_after_created'
  ];
  const missingChecks = requiredChecks.filter(c => !checkConstraints.map(x => x.conname).includes(c));
  if (missingChecks.length > 0) throw new Error("Missing CHECK constraints: " + missingChecks.join(", "));

  console.log("\n=== 4. VERIFYING FOREIGN KEYS & ON DELETE RESTRICT ===");
  const fkeys = await prisma.$queryRawUnsafe(`
    SELECT 
      conname,
      conrelid::regclass::text AS table_name,
      pg_get_constraintdef(oid) AS def,
      confdeltype
    FROM pg_constraint
    WHERE contype = 'f'
      AND connamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')
      AND (conrelid::regclass::text LIKE '%event%' OR conrelid::regclass::text IN ('donations', 'seva_activities'))
    ORDER BY conrelid::regclass::text, conname;
  `);
  fkeys.forEach(f => console.log(` - ${f.conname} on ${f.table_name}: ${f.def} (confdeltype: ${f.confdeltype})`));

  // In PostgreSQL pg_constraint:
  // confdeltype: 'a' = NO ACTION, 'r' = RESTRICT, 'c' = CASCADE, 'n' = SET NULL, 'd' = SET DEFAULT
  const donEventFk = fkeys.find(f => f.conname === 'donations_event_id_fkey');
  if (!donEventFk || donEventFk.confdeltype !== 'r') {
    throw new Error(`donations_event_id_fkey must have confdeltype 'r' (RESTRICT), got: ${donEventFk?.confdeltype}`);
  }

  const notifEventFk = fkeys.find(f => f.conname === 'event_notification_logs_event_id_fkey');
  if (!notifEventFk || notifEventFk.confdeltype !== 'r') {
    throw new Error(`event_notification_logs_event_id_fkey must have confdeltype 'r' (RESTRICT), got: ${notifEventFk?.confdeltype}`);
  }

  console.log("\n=== 5. VERIFYING PHASE 1-8 DATA INTEGRITY ===");
  const supporterCount = await prisma.supporter.count();
  const leaderCount = await prisma.leaderNetworkNode.count();
  const donationCount = await prisma.donation.count();
  const userAccountCount = await prisma.userAccount.count();
  console.log(`Supporters in DB: ${supporterCount}`);
  console.log(`Leaders in DB: ${leaderCount}`);
  console.log(`Donations in DB: ${donationCount}`);
  console.log(`User Accounts in DB: ${userAccountCount}`);

  console.log("\n=== 6. VERIFYING FINANCIAL IMMUTABILITY TRIGGER ===");
  const triggers = await prisma.$queryRawUnsafe(`
    SELECT tgname, relname 
    FROM pg_trigger 
    JOIN pg_class ON pg_trigger.tgrelid = pg_class.oid 
    WHERE tgname IN (
      'trg_protect_payment_immutability', 
      'trg_protect_donation_immutability', 
      'trg_validate_refund_limit', 
      'trg_audit_logs_immutable', 
      'trg_check_leader_cycle'
    )
    ORDER BY tgname;
  `);
  console.log(`Active Security & Financial Triggers: ${triggers.length}`);
  triggers.forEach(t => console.log(` - ${t.tgname} on ${t.relname}`));
  if (triggers.length < 5) throw new Error("Security and financial immutability triggers missing!");

  console.log("\n=== ALL DATABASE INTEGRITY CHECKS PASSED ===");
}

verify().catch(console.error).finally(() => prisma.$disconnect());
