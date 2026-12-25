ALTER TABLE "appointments"
  ADD COLUMN IF NOT EXISTS "checked_in_at" TIMESTAMPTZ(3);

ALTER TABLE "clinic_members"
  ADD COLUMN IF NOT EXISTS "show_in_vitrine" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "use_clinic_letterhead" BOOLEAN NOT NULL DEFAULT true;
