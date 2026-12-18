-- Stage 14: Professional profile customization & dedicated WebP avatar storage

ALTER TABLE "professionals"
  ADD COLUMN IF NOT EXISTS "display_name" VARCHAR(120),
  ADD COLUMN IF NOT EXISTS "headline" VARCHAR(120),
  ADD COLUMN IF NOT EXISTS "bio" VARCHAR(400),
  ADD COLUMN IF NOT EXISTS "public_email" VARCHAR(160),
  ADD COLUMN IF NOT EXISTS "avatar_mode" VARCHAR(16) NOT NULL DEFAULT 'google',
  ADD COLUMN IF NOT EXISTS "avatar_version" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "profile_customized" BOOLEAN NOT NULL DEFAULT false;

-- Backfill avatar_mode cleanly for existing accounts: 'google' when a Google photo URL exists, else 'initials'
UPDATE "professionals"
SET "avatar_mode" = CASE
  WHEN "avatar_url" IS NOT NULL AND length(trim("avatar_url")) > 0 THEN 'google'
  ELSE 'initials'
END
WHERE "profile_customized" = false;

-- Backfill display_name from existing name so legacy profiles stay 100% consistent
UPDATE "professionals"
SET "display_name" = left(trim("name"), 120)
WHERE "display_name" IS NULL AND "name" IS NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'professionals_avatar_mode_check'
  ) THEN
    ALTER TABLE "professionals"
      ADD CONSTRAINT "professionals_avatar_mode_check"
      CHECK ("avatar_mode" IN ('custom', 'google', 'initials'));
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "professional_avatars" (
  "professional_id" UUID NOT NULL,
  "image_data" BYTEA NOT NULL,
  "content_type" VARCHAR(32) NOT NULL DEFAULT 'image/webp',
  "etag" VARCHAR(80) NOT NULL,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "professional_avatars_pkey" PRIMARY KEY ("professional_id"),
  CONSTRAINT "professional_avatars_professional_id_fkey"
    FOREIGN KEY ("professional_id")
    REFERENCES "professionals"("id")
    ON DELETE CASCADE
    ON UPDATE CASCADE
);
