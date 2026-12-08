DO $$ BEGIN
  CREATE TYPE "AppointmentModality" AS ENUM ('ONLINE', 'IN_PERSON');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

ALTER TABLE "professionals"
  ADD COLUMN IF NOT EXISTS "offers_online" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "offers_in_person" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "clinic_address" TEXT;

ALTER TABLE "appointments"
  ADD COLUMN IF NOT EXISTS "modality" "AppointmentModality" NOT NULL DEFAULT 'ONLINE';

ALTER TABLE "patients"
  ADD COLUMN IF NOT EXISTS "cpf" TEXT,
  ADD COLUMN IF NOT EXISTS "birth_date" DATE,
  ADD COLUMN IF NOT EXISTS "notes" TEXT,
  ADD COLUMN IF NOT EXISTS "preferred_modality" "AppointmentModality";
