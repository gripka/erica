-- Stage 4: Módulo Financeiro + Cobrança via Pix (BR Code)

ALTER TABLE "professionals"
  ADD COLUMN IF NOT EXISTS "default_session_price_cents" INTEGER,
  ADD COLUMN IF NOT EXISTS "pix_key" TEXT,
  ADD COLUMN IF NOT EXISTS "pix_key_type" TEXT,
  ADD COLUMN IF NOT EXISTS "pix_recipient_name" TEXT,
  ADD COLUMN IF NOT EXISTS "pix_recipient_city" TEXT;

ALTER TABLE "patients"
  ADD COLUMN IF NOT EXISTS "custom_session_price_cents" INTEGER;

ALTER TABLE "appointments"
  ADD COLUMN IF NOT EXISTS "price_cents" INTEGER,
  ADD COLUMN IF NOT EXISTS "payment_status" TEXT NOT NULL DEFAULT 'PENDING',
  ADD COLUMN IF NOT EXISTS "payment_method" TEXT,
  ADD COLUMN IF NOT EXISTS "paid_at" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "payment_notes" TEXT;

CREATE INDEX IF NOT EXISTS "appointments_professional_id_payment_status_starts_at_idx"
  ON "appointments"("professional_id", "payment_status", "starts_at");
