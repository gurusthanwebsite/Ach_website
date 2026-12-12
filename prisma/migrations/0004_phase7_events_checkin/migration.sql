-- Phase 7: Event check-in tracking fields on event_registrations and event_volunteers

ALTER TABLE "event_registrations"
  ADD COLUMN IF NOT EXISTS "checked_in_at" TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS "checked_in_by_id" UUID;

ALTER TABLE "event_volunteers"
  ADD COLUMN IF NOT EXISTS "checked_in_by_id" UUID;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'event_registrations_checked_in_by_id_fkey'
  ) THEN
    ALTER TABLE "event_registrations"
      ADD CONSTRAINT "event_registrations_checked_in_by_id_fkey"
      FOREIGN KEY ("checked_in_by_id") REFERENCES "user_accounts"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'event_volunteers_checked_in_by_id_fkey'
  ) THEN
    ALTER TABLE "event_volunteers"
      ADD CONSTRAINT "event_volunteers_checked_in_by_id_fkey"
      FOREIGN KEY ("checked_in_by_id") REFERENCES "user_accounts"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
