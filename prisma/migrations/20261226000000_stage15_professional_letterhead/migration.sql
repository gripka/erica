-- Stage 15: Customizable Professional Letterhead Settings & Private WebP Assets (Logo & Signature)

CREATE TABLE IF NOT EXISTS "professional_letterhead_settings" (
  "professional_id" UUID NOT NULL,
  "layout" VARCHAR(16) NOT NULL DEFAULT 'classic',
  "accent_color" VARCHAR(16) NOT NULL DEFAULT 'green',
  "show_logo" BOOLEAN NOT NULL DEFAULT true,
  "logo_scale" VARCHAR(8) NOT NULL DEFAULT 'md',
  "show_watermark" BOOLEAN NOT NULL DEFAULT false,
  "show_signature" BOOLEAN NOT NULL DEFAULT true,
  "apply_to_receipts" BOOLEAN NOT NULL DEFAULT true,
  "header_name" VARCHAR(120),
  "header_crp" VARCHAR(40),
  "header_specialty" VARCHAR(160),
  "header_contact" VARCHAR(200),
  "header_address" VARCHAR(240),
  "footer_text" VARCHAR(240),
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "professional_letterhead_settings_pkey" PRIMARY KEY ("professional_id"),
  CONSTRAINT "professional_letterhead_settings_professional_id_fkey"
    FOREIGN KEY ("professional_id")
    REFERENCES "professionals"("id")
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT "professional_letterhead_settings_layout_check"
    CHECK ("layout" IN ('classic', 'editorial', 'minimal')),
  CONSTRAINT "professional_letterhead_settings_accent_color_check"
    CHECK ("accent_color" IN ('green', 'graphite', 'navy')),
  CONSTRAINT "professional_letterhead_settings_logo_scale_check"
    CHECK ("logo_scale" IN ('sm', 'md', 'lg'))
);

CREATE TABLE IF NOT EXISTS "professional_letterhead_assets" (
  "professional_id" UUID NOT NULL,
  "asset_type" VARCHAR(16) NOT NULL,
  "image_data" BYTEA NOT NULL,
  "content_type" VARCHAR(32) NOT NULL DEFAULT 'image/webp',
  "width" INTEGER NOT NULL,
  "height" INTEGER NOT NULL,
  "etag" VARCHAR(80) NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "professional_letterhead_assets_pkey" PRIMARY KEY ("professional_id", "asset_type"),
  CONSTRAINT "professional_letterhead_assets_professional_id_fkey"
    FOREIGN KEY ("professional_id")
    REFERENCES "professionals"("id")
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT "professional_letterhead_assets_type_check"
    CHECK ("asset_type" IN ('logo', 'signature'))
);
