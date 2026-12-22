-- Stage 15b: Persist document font_size ('10pt' | '11pt' | '12pt' | '13pt') on professional_letterhead_settings

ALTER TABLE "professional_letterhead_settings"
  ADD COLUMN IF NOT EXISTS "font_size" VARCHAR(8) NOT NULL DEFAULT '11pt';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'professional_letterhead_settings_font_size_check'
  ) THEN
    ALTER TABLE "professional_letterhead_settings"
      ADD CONSTRAINT "professional_letterhead_settings_font_size_check"
      CHECK ("font_size" IN ('10pt', '11pt', '12pt', '13pt'));
  END IF;
END $$;
