ALTER TABLE "professionals"
  ADD COLUMN IF NOT EXISTS "email" TEXT,
  ADD COLUMN IF NOT EXISTS "google_sub" TEXT,
  ADD COLUMN IF NOT EXISTS "avatar_url" TEXT,
  ADD COLUMN IF NOT EXISTS "crp" TEXT,
  ADD COLUMN IF NOT EXISTS "google_access_token_enc" TEXT,
  ADD COLUMN IF NOT EXISTS "google_refresh_token_enc" TEXT,
  ADD COLUMN IF NOT EXISTS "google_token_expires_at" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "google_calendar_connected" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "auto_create_google_meet" BOOLEAN NOT NULL DEFAULT false;

CREATE UNIQUE INDEX IF NOT EXISTS "professionals_email_key" ON "professionals"("email");
CREATE UNIQUE INDEX IF NOT EXISTS "professionals_google_sub_key" ON "professionals"("google_sub");

ALTER TABLE "appointments"
  ADD COLUMN IF NOT EXISTS "meeting_url" TEXT;
