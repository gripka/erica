-- Migration #42: Issued receipts registry, Receita Saúde tracking, and financial responsible email

ALTER TABLE "patients"
  ADD COLUMN IF NOT EXISTS "financial_responsible_email" TEXT;

ALTER TABLE "appointments"
  ADD COLUMN IF NOT EXISTS "receita_saude_reported_at" TIMESTAMPTZ(3);

ALTER TABLE "patient_packages"
  ADD COLUMN IF NOT EXISTS "receita_saude_reported_at" TIMESTAMPTZ(3);

CREATE TABLE IF NOT EXISTS "issued_receipts" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "professional_id" UUID NOT NULL,
  "patient_id" UUID NOT NULL,
  "year" INTEGER NOT NULL,
  "sequence_number" INTEGER NOT NULL,
  "receipt_number" VARCHAR(32) NOT NULL,
  "kind" VARCHAR(32) NOT NULL,
  "appointment_id" UUID,
  "patient_package_id" UUID,
  "appointment_ids" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "reference_month" VARCHAR(7),
  "amount_cents" INTEGER NOT NULL,
  "beneficiary_name" TEXT NOT NULL,
  "beneficiary_cpf" TEXT,
  "payer_name" TEXT NOT NULL,
  "payer_cpf" TEXT,
  "payer_email" TEXT,
  "cid_code" TEXT,
  "status" VARCHAR(16) NOT NULL DEFAULT 'ISSUED',
  "issued_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "sent_to_email" TEXT,
  "sent_at" TIMESTAMPTZ(3),
  "last_error_code" VARCHAR(120),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "issued_receipts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "issued_receipts_professional_id_fkey"
    FOREIGN KEY ("professional_id") REFERENCES "professionals"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "issued_receipts_patient_id_fkey"
    FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "issued_receipts_appointment_id_fkey"
    FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "issued_receipts_patient_package_id_fkey"
    FOREIGN KEY ("patient_package_id") REFERENCES "patient_packages"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "uq_issued_receipts_prof_year_seq"
  ON "issued_receipts"("professional_id", "year", "sequence_number");

CREATE UNIQUE INDEX IF NOT EXISTS "uq_issued_receipts_prof_number"
  ON "issued_receipts"("professional_id", "receipt_number");

CREATE INDEX IF NOT EXISTS "idx_issued_receipts_prof_patient_issued"
  ON "issued_receipts"("professional_id", "patient_id", "issued_at" DESC);

CREATE INDEX IF NOT EXISTS "idx_issued_receipts_prof_appt"
  ON "issued_receipts"("professional_id", "appointment_id");

CREATE INDEX IF NOT EXISTS "idx_issued_receipts_prof_pkg"
  ON "issued_receipts"("professional_id", "patient_package_id");
