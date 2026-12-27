ALTER TABLE "patients"
  ADD COLUMN IF NOT EXISTS "needs_review" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS "patients_professional_id_needs_review_idx"
  ON "patients"("professional_id", "needs_review");

ALTER TABLE "appointments"
  ALTER COLUMN "patient_id" DROP NOT NULL;

ALTER TABLE "appointments"
  ADD COLUMN IF NOT EXISTS "requester_name" VARCHAR(120),
  ADD COLUMN IF NOT EXISTS "requester_phone" VARCHAR(25),
  ADD COLUMN IF NOT EXISTS "requester_email" VARCHAR(160),
  ADD COLUMN IF NOT EXISTS "requester_notes" TEXT;
