-- CreateEnum
CREATE TYPE "EventCategory" AS ENUM ('MEDITATION', 'RETREAT', 'ANNADANAM', 'GIRIVALAM', 'DISCOURSE', 'SEVA');

-- CreateEnum
CREATE TYPE "EventStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'COMPLETED', 'ARCHIVED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "RegistrationStatus" AS ENUM ('CONFIRMED', 'WAITLISTED', 'ATTENDED', 'CANCELLED', 'NO_SHOW');

-- CreateEnum
CREATE TYPE "VolunteerStatus" AS ENUM ('ENROLLED', 'ASSIGNED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "TaskPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'URGENT');

-- CreateEnum
CREATE TYPE "TaskStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "NotificationChannel" AS ENUM ('SMS', 'EMAIL', 'WHATSAPP');

-- CreateEnum
CREATE TYPE "NotificationSimulatedStatus" AS ENUM ('SIMULATED_DISPATCHED_ONLY', 'SIMULATION_FAILED', 'SIMULATION_LOGGED');

-- AlterTable
ALTER TABLE "donations" ADD COLUMN     "event_id" UUID;

-- CreateTable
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

-- CreateTable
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

-- CreateTable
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

-- CreateTable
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

-- CreateTable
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

-- CreateIndex
CREATE UNIQUE INDEX "events_slug_key" ON "events"("slug");

-- CreateIndex
CREATE INDEX "events_category_status_idx" ON "events"("category", "status");

-- CreateIndex
CREATE INDEX "events_start_date_idx" ON "events"("start_date");

-- CreateIndex
CREATE UNIQUE INDEX "event_registrations_registration_number_key" ON "event_registrations"("registration_number");

-- CreateIndex
CREATE INDEX "event_registrations_event_id_status_idx" ON "event_registrations"("event_id", "status");

-- CreateIndex
CREATE INDEX "event_registrations_supporter_id_idx" ON "event_registrations"("supporter_id");

-- CreateIndex
CREATE INDEX "event_registrations_contact_phone_idx" ON "event_registrations"("contact_phone");

-- CreateIndex
CREATE UNIQUE INDEX "event_registrations_event_id_contact_phone_key" ON "event_registrations"("event_id", "contact_phone");

-- CreateIndex
CREATE INDEX "event_volunteers_event_id_status_idx" ON "event_volunteers"("event_id", "status");

-- CreateIndex
CREATE INDEX "event_volunteers_assigned_leader_id_idx" ON "event_volunteers"("assigned_leader_id");

-- CreateIndex
CREATE UNIQUE INDEX "event_volunteers_event_id_contact_phone_key" ON "event_volunteers"("event_id", "contact_phone");

-- CreateIndex
CREATE INDEX "seva_activities_event_id_status_idx" ON "seva_activities"("event_id", "status");

-- CreateIndex
CREATE INDEX "seva_activities_assigned_leader_id_idx" ON "seva_activities"("assigned_leader_id");

-- CreateIndex
CREATE INDEX "seva_activities_assigned_volunteer_id_idx" ON "seva_activities"("assigned_volunteer_id");

-- CreateIndex
CREATE INDEX "event_notification_logs_event_id_status_idx" ON "event_notification_logs"("event_id", "status");

-- CreateIndex
CREATE INDEX "event_notification_logs_registration_id_idx" ON "event_notification_logs"("registration_id");

-- CreateIndex
CREATE INDEX "donations_event_id_idx" ON "donations"("event_id");

-- AddForeignKey
ALTER TABLE "donations" ADD CONSTRAINT "donations_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "events" ADD CONSTRAINT "events_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_registrations" ADD CONSTRAINT "event_registrations_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_registrations" ADD CONSTRAINT "event_registrations_supporter_id_fkey" FOREIGN KEY ("supporter_id") REFERENCES "supporters"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_volunteers" ADD CONSTRAINT "event_volunteers_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_volunteers" ADD CONSTRAINT "event_volunteers_supporter_id_fkey" FOREIGN KEY ("supporter_id") REFERENCES "supporters"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_volunteers" ADD CONSTRAINT "event_volunteers_assigned_leader_id_fkey" FOREIGN KEY ("assigned_leader_id") REFERENCES "leader_network_nodes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seva_activities" ADD CONSTRAINT "seva_activities_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seva_activities" ADD CONSTRAINT "seva_activities_assigned_leader_id_fkey" FOREIGN KEY ("assigned_leader_id") REFERENCES "leader_network_nodes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seva_activities" ADD CONSTRAINT "seva_activities_assigned_volunteer_id_fkey" FOREIGN KEY ("assigned_volunteer_id") REFERENCES "event_volunteers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_notification_logs" ADD CONSTRAINT "event_notification_logs_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_notification_logs" ADD CONSTRAINT "event_notification_logs_registration_id_fkey" FOREIGN KEY ("registration_id") REFERENCES "event_registrations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

