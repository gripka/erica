ALTER TABLE "appointments"
  ADD COLUMN IF NOT EXISTS "google_conflict_type" VARCHAR(32),
  ADD COLUMN IF NOT EXISTS "google_conflict_starts_at" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "google_conflict_ends_at" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "google_conflict_detected_at" TIMESTAMPTZ(3);

CREATE INDEX IF NOT EXISTS "appointments_professional_id_google_conflict_type_idx"
  ON "appointments"("professional_id", "google_conflict_type");

ALTER TABLE "appointment_series"
  ADD COLUMN IF NOT EXISTS "price_cents" INTEGER;
