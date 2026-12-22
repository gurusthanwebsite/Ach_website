-- Phase 8: Append-only LedgerEntry table for Razorpay donations, refunds, expenses & reversals

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'LedgerEntryType') THEN
    CREATE TYPE "LedgerEntryType" AS ENUM ('DONATION', 'REFUND', 'EXPENSE', 'REVERSAL');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "ledger_entries" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "entry_type" "LedgerEntryType" NOT NULL,
  "amount_paisa" BIGINT NOT NULL,
  "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
  "cause" VARCHAR(60) NOT NULL,
  "donation_id" UUID,
  "refund_id" UUID,
  "expense_id" UUID,
  "reverses_entry_id" UUID,
  "gateway_payment_id" VARCHAR(120),
  "reference" VARCHAR(120),
  "notes" TEXT,
  "created_by_user_id" UUID,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "ledger_entries_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ledger_entries_created_by_user_id_fkey"
    FOREIGN KEY ("created_by_user_id") REFERENCES "user_accounts"("id")
    ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "ledger_entries_entry_type_created_at_idx" ON "ledger_entries"("entry_type", "created_at");
CREATE INDEX IF NOT EXISTS "ledger_entries_cause_created_at_idx" ON "ledger_entries"("cause", "created_at");
CREATE INDEX IF NOT EXISTS "ledger_entries_donation_id_idx" ON "ledger_entries"("donation_id");
CREATE INDEX IF NOT EXISTS "ledger_entries_gateway_payment_id_idx" ON "ledger_entries"("gateway_payment_id");

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gurusthan_app') THEN
    GRANT SELECT, INSERT ON TABLE "ledger_entries" TO gurusthan_app;
  END IF;
END $$;
