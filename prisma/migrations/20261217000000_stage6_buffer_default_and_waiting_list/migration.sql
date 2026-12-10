-- Adjust professionals.buffer_minutes default to 0 (non-destructive; keeps existing rows intact)
ALTER TABLE "professionals"
  ALTER COLUMN "buffer_minutes" SET DEFAULT 0;

-- Add waiting list fields to patients (isolated by professional_id, additive with safe defaults)
ALTER TABLE "patients"
  ADD COLUMN IF NOT EXISTS "waiting_list" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "waiting_list_preference" TEXT;

-- Multi-tenant composite index for waiting list queries per professional
CREATE INDEX IF NOT EXISTS "patients_professional_id_waiting_list_idx"
  ON "patients"("professional_id", "waiting_list");
