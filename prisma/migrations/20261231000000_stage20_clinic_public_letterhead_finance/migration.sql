-- Stage 20: Clinic public booking page, shared letterhead settings, and consolidated finance rules

ALTER TABLE "clinics"
  ADD COLUMN IF NOT EXISTS "public_booking_enabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "public_description" TEXT,
  ADD COLUMN IF NOT EXISTS "public_address" TEXT,
  ADD COLUMN IF NOT EXISTS "public_phone" TEXT,
  ADD COLUMN IF NOT EXISTS "public_website" TEXT;

CREATE TABLE IF NOT EXISTS "clinic_letterhead_settings" (
  "clinic_id" UUID NOT NULL,
  "layout" TEXT NOT NULL DEFAULT 'classic',
  "accent_color" TEXT NOT NULL DEFAULT 'green',
  "logo_scale" TEXT NOT NULL DEFAULT 'md',
  "header_title" TEXT NOT NULL,
  "header_contact" TEXT,
  "header_address" TEXT,
  "footer_text" TEXT,
  "logo_data" BYTEA,
  "logo_width" INTEGER,
  "logo_height" INTEGER,
  "logo_etag" TEXT,
  "logo_version" INTEGER NOT NULL DEFAULT 0,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "clinic_letterhead_settings_pkey" PRIMARY KEY ("clinic_id"),
  CONSTRAINT "clinic_letterhead_settings_clinic_id_fkey"
    FOREIGN KEY ("clinic_id")
    REFERENCES "clinics"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "clinic_letterhead_settings_layout_check"
    CHECK ("layout" IN ('classic', 'editorial', 'minimal')),
  CONSTRAINT "clinic_letterhead_settings_accent_color_check"
    CHECK ("accent_color" IN ('green', 'graphite', 'navy')),
  CONSTRAINT "clinic_letterhead_settings_logo_scale_check"
    CHECK ("logo_scale" IN ('sm', 'md', 'lg'))
);

ALTER TABLE "professional_letterhead_settings"
  ADD COLUMN IF NOT EXISTS "use_clinic_letterhead" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS "clinic_finance_rules" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "clinic_id" UUID NOT NULL,
  "professional_id" UUID NOT NULL,
  "model" TEXT NOT NULL DEFAULT 'none',
  "clinic_share_pct" NUMERIC(5,2),
  "fixed_fee_cents" INTEGER,
  "room_hourly_cents" INTEGER,
  "apply_to_online" BOOLEAN NOT NULL DEFAULT false,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "clinic_finance_rules_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "clinic_finance_rules_clinic_id_fkey"
    FOREIGN KEY ("clinic_id")
    REFERENCES "clinics"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "clinic_finance_rules_professional_id_fkey"
    FOREIGN KEY ("professional_id")
    REFERENCES "professionals"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "clinic_finance_rules_clinic_id_professional_id_key"
    UNIQUE ("clinic_id", "professional_id"),
  CONSTRAINT "clinic_finance_rules_model_check"
    CHECK ("model" IN ('none', 'percentage', 'fixed_per_session', 'room_hourly'))
);

CREATE INDEX IF NOT EXISTS "clinic_finance_rules_clinic_id_idx"
  ON "clinic_finance_rules"("clinic_id");
