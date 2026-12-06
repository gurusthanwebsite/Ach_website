-- =====================================================================
-- GURUSTHAN CONNECT — PHASE 9 DATABASE MIGRATION SCRIPT
-- Modules: Events, Registrations, Volunteers, Seva Coordination, Simulated Notifications
-- Migration: 0002_phase9_events_seva
-- Target Engine: PostgreSQL 15+
-- =====================================================================

-- -------------------------------------------------------------
-- 1. Create Enums
-- -------------------------------------------------------------
CREATE TYPE "EventCategory" AS ENUM ('MEDITATION', 'RETREAT', 'ANNADANAM', 'GIRIVALAM', 'DISCOURSE', 'SEVA');
CREATE TYPE "EventStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'COMPLETED', 'ARCHIVED', 'CANCELLED');
CREATE TYPE "RegistrationStatus" AS ENUM ('CONFIRMED', 'WAITLISTED', 'ATTENDED', 'CANCELLED', 'NO_SHOW');
CREATE TYPE "VolunteerStatus" AS ENUM ('ENROLLED', 'ASSIGNED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED');
CREATE TYPE "TaskPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'URGENT');
CREATE TYPE "TaskStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');
CREATE TYPE "NotificationChannel" AS ENUM ('SMS', 'EMAIL', 'WHATSAPP');
CREATE TYPE "NotificationSimulatedStatus" AS ENUM ('SIMULATED_DISPATCHED_ONLY', 'SIMULATION_FAILED', 'SIMULATION_LOGGED');

-- -------------------------------------------------------------
-- 2. Modify Existing Financial Table (Additive & Optional Only)
-- -------------------------------------------------------------
ALTER TABLE "donations" ADD COLUMN "event_id" UUID;

-- -------------------------------------------------------------
-- 3. Create Model 1: events
-- -------------------------------------------------------------
CREATE TABLE "events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "slug" VARCHAR(120) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "category" "EventCategory" NOT NULL,
    "description" TEXT,
    "venue" VARCHAR(200) NOT NULL,
    "address" TEXT,
    "start_date" TIMESTAMPTZ NOT NULL,
    "end_date" TIMESTAMPTZ NOT NULL,
    "schedule" JSONB,
    "capacity" INTEGER NOT NULL DEFAULT 0,
    "registration_deadline" TIMESTAMPTZ,
    "status" "EventStatus" NOT NULL DEFAULT 'DRAFT',
    "is_public" BOOLEAN NOT NULL DEFAULT true,
    "featured_image" VARCHAR(512),
    "created_by_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "events_pkey" PRIMARY KEY ("id")
);

-- -------------------------------------------------------------
-- 4. Create Model 2: event_registrations
-- -------------------------------------------------------------
CREATE TABLE "event_registrations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "event_id" UUID NOT NULL,
    "supporter_id" UUID,
    "registration_number" VARCHAR(60) NOT NULL,
    "participant_name" VARCHAR(150) NOT NULL,
    "contact_phone" VARCHAR(25) NOT NULL,
    "contact_email" VARCHAR(255),
    "city" VARCHAR(100),
    "attendee_count" INTEGER NOT NULL DEFAULT 1,
    "special_needs_notes" TEXT,
    "status" "RegistrationStatus" NOT NULL DEFAULT 'CONFIRMED',
    "registered_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cancelled_at" TIMESTAMPTZ,
    "cancellation_reason" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "event_registrations_pkey" PRIMARY KEY ("id")
);

-- -------------------------------------------------------------
-- 5. Create Model 3: event_volunteers
-- -------------------------------------------------------------
CREATE TABLE "event_volunteers" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "event_id" UUID NOT NULL,
    "supporter_id" UUID,
    "assigned_leader_id" UUID,
    "volunteer_name" VARCHAR(150) NOT NULL,
    "contact_phone" VARCHAR(25) NOT NULL,
    "contact_email" VARCHAR(255),
    "seva_area" VARCHAR(100) NOT NULL,
    "role_responsibility" VARCHAR(200),
    "availability_schedule" VARCHAR(255),
    "status" "VolunteerStatus" NOT NULL DEFAULT 'ENROLLED',
    "checked_in_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "event_volunteers_pkey" PRIMARY KEY ("id")
);

-- -------------------------------------------------------------
-- 6. Create Model 4: seva_activities
-- -------------------------------------------------------------
CREATE TABLE "seva_activities" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "event_id" UUID,
    "assigned_leader_id" UUID,
    "assigned_volunteer_id" UUID,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "seva_category" VARCHAR(100) NOT NULL,
    "priority" "TaskPriority" NOT NULL DEFAULT 'MEDIUM',
    "status" "TaskStatus" NOT NULL DEFAULT 'PENDING',
    "checklists" JSONB,
    "due_date" TIMESTAMPTZ,
    "completed_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "seva_activities_pkey" PRIMARY KEY ("id")
);

-- -------------------------------------------------------------
-- 7. Create Model 5: event_notification_logs
-- -------------------------------------------------------------
CREATE TABLE "event_notification_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "event_id" UUID,
    "registration_id" UUID,
    "channel" "NotificationChannel" NOT NULL,
    "recipient" VARCHAR(255) NOT NULL,
    "template_id" VARCHAR(80) NOT NULL,
    "payload" JSONB NOT NULL,
    "status" "NotificationSimulatedStatus" NOT NULL DEFAULT 'SIMULATED_DISPATCHED_ONLY',
    "simulation_notice" VARCHAR(255) NOT NULL DEFAULT 'SIMULATION ONLY - No external SMS, WhatsApp or email gateway invoked.',
    "dispatched_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_notification_logs_pkey" PRIMARY KEY ("id")
);

-- -------------------------------------------------------------
-- 8. Create Indexes and Unique Constraints
-- -------------------------------------------------------------
CREATE UNIQUE INDEX "events_slug_key" ON "events"("slug");
CREATE INDEX "events_category_status_idx" ON "events"("category", "status");
CREATE INDEX "events_start_date_idx" ON "events"("start_date");

CREATE UNIQUE INDEX "event_registrations_registration_number_key" ON "event_registrations"("registration_number");
CREATE INDEX "event_registrations_event_id_status_idx" ON "event_registrations"("event_id", "status");
CREATE INDEX "event_registrations_supporter_id_idx" ON "event_registrations"("supporter_id");
CREATE INDEX "event_registrations_contact_phone_idx" ON "event_registrations"("contact_phone");
CREATE UNIQUE INDEX "event_registrations_event_id_contact_phone_key" ON "event_registrations"("event_id", "contact_phone");

CREATE INDEX "event_volunteers_event_id_status_idx" ON "event_volunteers"("event_id", "status");
CREATE INDEX "event_volunteers_assigned_leader_id_idx" ON "event_volunteers"("assigned_leader_id");
CREATE UNIQUE INDEX "event_volunteers_event_id_contact_phone_key" ON "event_volunteers"("event_id", "contact_phone");

CREATE INDEX "seva_activities_event_id_status_idx" ON "seva_activities"("event_id", "status");
CREATE INDEX "seva_activities_assigned_leader_id_idx" ON "seva_activities"("assigned_leader_id");
CREATE INDEX "seva_activities_assigned_volunteer_id_idx" ON "seva_activities"("assigned_volunteer_id");

CREATE INDEX "event_notification_logs_event_id_status_idx" ON "event_notification_logs"("event_id", "status");
CREATE INDEX "event_notification_logs_registration_id_idx" ON "event_notification_logs"("registration_id");

CREATE INDEX "donations_event_id_idx" ON "donations"("event_id");

-- -------------------------------------------------------------
-- 9. Add Foreign Keys with Non-Destructive Restricted / SetNull Behaviors
-- -------------------------------------------------------------
-- Donation -> Event (RESTRICT: Events with financial offerings cannot be deleted)
ALTER TABLE "donations" ADD CONSTRAINT "donations_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Event -> UserAccount (SET NULL: Event survives if admin is retired)
ALTER TABLE "events" ADD CONSTRAINT "events_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- EventRegistration -> Event (RESTRICT: Events with attendees cannot be deleted)
ALTER TABLE "event_registrations" ADD CONSTRAINT "event_registrations_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "event_registrations" ADD CONSTRAINT "event_registrations_supporter_id_fkey" FOREIGN KEY ("supporter_id") REFERENCES "supporters"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- EventVolunteer -> Event (RESTRICT: Events with seva volunteers cannot be deleted)
ALTER TABLE "event_volunteers" ADD CONSTRAINT "event_volunteers_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "event_volunteers" ADD CONSTRAINT "event_volunteers_supporter_id_fkey" FOREIGN KEY ("supporter_id") REFERENCES "supporters"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "event_volunteers" ADD CONSTRAINT "event_volunteers_assigned_leader_id_fkey" FOREIGN KEY ("assigned_leader_id") REFERENCES "leader_network_nodes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- SevaActivity -> Event (RESTRICT: Events with seva tasks cannot be deleted)
ALTER TABLE "seva_activities" ADD CONSTRAINT "seva_activities_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "seva_activities" ADD CONSTRAINT "seva_activities_assigned_leader_id_fkey" FOREIGN KEY ("assigned_leader_id") REFERENCES "leader_network_nodes"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "seva_activities" ADD CONSTRAINT "seva_activities_assigned_volunteer_id_fkey" FOREIGN KEY ("assigned_volunteer_id") REFERENCES "event_volunteers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- EventNotificationLog -> Event (RESTRICT: Events with notification logs cannot be deleted)
ALTER TABLE "event_notification_logs" ADD CONSTRAINT "event_notification_logs_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "event_notification_logs" ADD CONSTRAINT "event_notification_logs_registration_id_fkey" FOREIGN KEY ("registration_id") REFERENCES "event_registrations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- -------------------------------------------------------------
-- 10. PostgreSQL CHECK Constraints (Data Integrity Enforcement)
-- -------------------------------------------------------------
ALTER TABLE "events" ADD CONSTRAINT "chk_events_capacity_non_negative" CHECK ("capacity" >= 0);
ALTER TABLE "events" ADD CONSTRAINT "chk_events_date_order" CHECK ("end_date" >= "start_date");
ALTER TABLE "events" ADD CONSTRAINT "chk_events_deadline_valid" CHECK ("registration_deadline" IS NULL OR "registration_deadline" <= "end_date");

ALTER TABLE "event_registrations" ADD CONSTRAINT "chk_registrations_attendee_count_positive" CHECK ("attendee_count" >= 1);
ALTER TABLE "event_registrations" ADD CONSTRAINT "chk_registrations_cancelled_after_registered" CHECK ("cancelled_at" IS NULL OR "cancelled_at" >= "registered_at");

ALTER TABLE "event_volunteers" ADD CONSTRAINT "chk_volunteers_checked_in_after_created" CHECK ("checked_in_at" IS NULL OR "checked_in_at" >= "created_at");

ALTER TABLE "seva_activities" ADD CONSTRAINT "chk_seva_completed_after_created" CHECK ("completed_at" IS NULL OR "completed_at" >= "created_at");

-- -------------------------------------------------------------
-- 11. Runtime Role (gurusthan_app) Hardened Least-Privilege Grants
-- -------------------------------------------------------------
GRANT SELECT, INSERT, UPDATE ON "events", "event_registrations", "event_volunteers", "seva_activities", "event_notification_logs" TO gurusthan_app;

