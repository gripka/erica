-- Expand patients table for full CRM profile (all additive with safe defaults)
ALTER TABLE "patients"
  ADD COLUMN IF NOT EXISTS "social_name" TEXT,
  ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN IF NOT EXISTS "patient_group" TEXT NOT NULL DEFAULT 'ADULT',
  ADD COLUMN IF NOT EXISTS "secondary_phone" TEXT,
  ADD COLUMN IF NOT EXISTS "rg" TEXT,
  ADD COLUMN IF NOT EXISTS "gender" TEXT,
  ADD COLUMN IF NOT EXISTS "tags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS "billing_plan" TEXT NOT NULL DEFAULT 'PER_SESSION',
  ADD COLUMN IF NOT EXISTS "send_reminders" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "zip_code" TEXT,
  ADD COLUMN IF NOT EXISTS "street" TEXT,
  ADD COLUMN IF NOT EXISTS "address_number" TEXT,
  ADD COLUMN IF NOT EXISTS "address_complement" TEXT,
  ADD COLUMN IF NOT EXISTS "neighborhood" TEXT,
  ADD COLUMN IF NOT EXISTS "city" TEXT,
  ADD COLUMN IF NOT EXISTS "state" TEXT,
  ADD COLUMN IF NOT EXISTS "guardian_name" TEXT,
  ADD COLUMN IF NOT EXISTS "guardian_relationship" TEXT,
  ADD COLUMN IF NOT EXISTS "guardian_phone" TEXT,
  ADD COLUMN IF NOT EXISTS "guardian_cpf" TEXT;

CREATE INDEX IF NOT EXISTS "patients_professional_id_status_idx" ON "patients"("professional_id", "status");
