-- Stage 24: Rotina clinica e sessoes
-- Retrocompatible schema additions for recurring series, package replacement credits/events,
-- AES-256-GCM encrypted quick drafts, and structured anamnesis templates/records.

-- 1. Sessoes recorrentes (appointment_series)
CREATE TABLE IF NOT EXISTS "appointment_series" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "professional_id" UUID NOT NULL,
  "patient_id" UUID NOT NULL,
  "frequency" TEXT NOT NULL,
  "weekday" INTEGER NOT NULL,
  "start_time" TEXT NOT NULL,
  "duration_minutes" INTEGER NOT NULL,
  "modality" TEXT NOT NULL,
  "room_id" UUID,
  "skip_blocked_holidays" BOOLEAN NOT NULL DEFAULT true,
  "total_occurrences" INTEGER,
  "until_date" DATE,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "appointment_series_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "appointment_series_frequency_check" CHECK ("frequency" IN ('weekly', 'biweekly')),
  CONSTRAINT "appointment_series_weekday_check" CHECK ("weekday" >= 0 AND "weekday" <= 6),
  CONSTRAINT "appointment_series_modality_check" CHECK ("modality" IN ('online', 'in_person')),
  CONSTRAINT "appointment_series_professional_id_fkey" FOREIGN KEY ("professional_id") REFERENCES "professionals"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "appointment_series_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "appointment_series_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "clinic_rooms"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "appointment_series_professional_id_patient_id_is_active_idx"
  ON "appointment_series"("professional_id", "patient_id", "is_active");

-- 2. Colunas em appointments: series_id, series_index, quick_draft (AES-256-GCM)
ALTER TABLE "appointments"
  ADD COLUMN IF NOT EXISTS "series_id" UUID,
  ADD COLUMN IF NOT EXISTS "series_index" INTEGER,
  ADD COLUMN IF NOT EXISTS "quick_draft_ciphertext" TEXT,
  ADD COLUMN IF NOT EXISTS "quick_draft_iv" TEXT,
  ADD COLUMN IF NOT EXISTS "quick_draft_tag" TEXT,
  ADD COLUMN IF NOT EXISTS "quick_draft_updated_at" TIMESTAMPTZ(3);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'appointments_series_id_fkey'
  ) THEN
    ALTER TABLE "appointments"
      ADD CONSTRAINT "appointments_series_id_fkey"
      FOREIGN KEY ("series_id") REFERENCES "appointment_series"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "appointments_professional_id_series_id_starts_at_idx"
  ON "appointments"("professional_id", "series_id", "starts_at");

-- 3. Pacotes mensais: creditos de reposicao, validade e eventos auditaveis
ALTER TABLE "patient_packages"
  ADD COLUMN IF NOT EXISTS "replacement_credits" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "valid_until" DATE;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'patient_packages_replacement_credits_check'
  ) THEN
    ALTER TABLE "patient_packages"
      ADD CONSTRAINT "patient_packages_replacement_credits_check"
      CHECK ("replacement_credits" >= 0);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "patient_package_events" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "package_id" UUID NOT NULL,
  "appointment_id" UUID,
  "event_type" TEXT NOT NULL,
  "delta" INTEGER NOT NULL,
  "note" TEXT,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "patient_package_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "patient_package_events_event_type_check" CHECK ("event_type" IN ('consume', 'credit_grant', 'credit_use', 'manual_adjust', 'refund')),
  CONSTRAINT "patient_package_events_package_id_fkey" FOREIGN KEY ("package_id") REFERENCES "patient_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "patient_package_events_appointment_id_fkey" FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "patient_package_events_package_id_created_at_idx"
  ON "patient_package_events"("package_id", "created_at" DESC);

-- 4. Anamnese estruturada e modelos (AES-256-GCM)
CREATE TABLE IF NOT EXISTS "anamnesis_templates" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "professional_id" UUID,
  "title" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "fields_json" JSONB NOT NULL,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "anamnesis_templates_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "anamnesis_templates_category_check" CHECK ("category" IN ('adult', 'child', 'couple', 'custom')),
  CONSTRAINT "anamnesis_templates_professional_id_fkey" FOREIGN KEY ("professional_id") REFERENCES "professionals"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "anamnesis_templates_professional_id_is_active_idx"
  ON "anamnesis_templates"("professional_id", "is_active");

CREATE TABLE IF NOT EXISTS "patient_anamneses" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "professional_id" UUID NOT NULL,
  "patient_id" UUID NOT NULL,
  "template_id" UUID,
  "title" TEXT NOT NULL,
  "content_ciphertext" TEXT NOT NULL,
  "content_iv" TEXT NOT NULL,
  "content_tag" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "patient_anamneses_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "patient_anamneses_professional_id_fkey" FOREIGN KEY ("professional_id") REFERENCES "professionals"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "patient_anamneses_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "patient_anamneses_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "anamnesis_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "patient_anamneses_professional_id_patient_id_updated_at_idx"
  ON "patient_anamneses"("professional_id", "patient_id", "updated_at" DESC);
