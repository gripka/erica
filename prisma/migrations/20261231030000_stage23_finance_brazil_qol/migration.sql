-- Stage 23: Financeiro sob medida para o consultorio brasileiro
-- Retrocompatible schema additions with safe backfill from existing legacy columns.

ALTER TABLE "patients"
  ADD COLUMN IF NOT EXISTS "has_financial_guardian" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "financial_guardian_name" TEXT,
  ADD COLUMN IF NOT EXISTS "financial_guardian_cpf" TEXT,
  ADD COLUMN IF NOT EXISTS "financial_guardian_relationship" TEXT,
  ADD COLUMN IF NOT EXISTS "session_fee_cents" INTEGER,
  ADD COLUMN IF NOT EXISTS "fee_updated_at" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "scheduled_fee_cents" INTEGER,
  ADD COLUMN IF NOT EXISTS "scheduled_fee_effective_date" DATE;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'patients_session_fee_cents_check'
  ) THEN
    ALTER TABLE "patients"
      ADD CONSTRAINT "patients_session_fee_cents_check"
      CHECK ("session_fee_cents" IS NULL OR "session_fee_cents" >= 0);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'patients_scheduled_fee_cents_check'
  ) THEN
    ALTER TABLE "patients"
      ADD CONSTRAINT "patients_scheduled_fee_cents_check"
      CHECK ("scheduled_fee_cents" IS NULL OR "scheduled_fee_cents" >= 0);
  END IF;
END $$;

ALTER TABLE "appointments"
  ADD COLUMN IF NOT EXISTS "absence_billing_mode" TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'appointments_absence_billing_mode_check'
  ) THEN
    ALTER TABLE "appointments"
      ADD CONSTRAINT "appointments_absence_billing_mode_check"
      CHECK ("absence_billing_mode" IS NULL OR "absence_billing_mode" IN ('billed', 'excused'));
  END IF;
END $$;

-- Safe backfill: custom_session_price_cents -> session_fee_cents
UPDATE "patients"
SET
  "session_fee_cents" = "custom_session_price_cents",
  "fee_updated_at" = COALESCE("fee_updated_at", "updated_at", "created_at")
WHERE "session_fee_cents" IS NULL
  AND "custom_session_price_cents" IS NOT NULL;

-- Safe backfill: financial_responsible_cpf -> financial_guardian_*
UPDATE "patients"
SET
  "has_financial_guardian" = true,
  "financial_guardian_cpf" = "financial_responsible_cpf",
  "financial_guardian_name" = COALESCE("financial_guardian_name", "guardian_name"),
  "financial_guardian_relationship" = COALESCE("financial_guardian_relationship", "guardian_relationship")
WHERE "financial_responsible_cpf" IS NOT NULL
  AND "financial_guardian_cpf" IS NULL;

-- Safe backfill: NO_SHOW appointments -> absence_billing_mode
UPDATE "appointments"
SET "absence_billing_mode" = CASE
  WHEN "payment_status" = 'EXEMPT' THEN 'excused'
  ELSE 'billed'
END
WHERE "status" = 'NO_SHOW'
  AND "absence_billing_mode" IS NULL;
