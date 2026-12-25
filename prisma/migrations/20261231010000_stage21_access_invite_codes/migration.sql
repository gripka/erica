-- Stage 21: Access invite codes, redemptions, and normalized professional credentials

CREATE TABLE IF NOT EXISTS "access_invite_codes" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "code_hash" TEXT NOT NULL,
  "code_hint" TEXT NOT NULL,
  "label" TEXT,
  "plan_tier" TEXT NOT NULL DEFAULT 'solo',
  "bound_email" TEXT,
  "max_uses" INTEGER NOT NULL DEFAULT 1,
  "used_count" INTEGER NOT NULL DEFAULT 0,
  "expires_at" TIMESTAMPTZ(3),
  "revoked_at" TIMESTAMPTZ(3),
  "created_by_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "access_invite_codes_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "access_invite_codes_code_hash_key" UNIQUE ("code_hash"),
  CONSTRAINT "access_invite_codes_created_by_id_fkey"
    FOREIGN KEY ("created_by_id")
    REFERENCES "professionals"("id")
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "access_invite_codes_plan_tier_check"
    CHECK ("plan_tier" IN ('solo', 'shared_room', 'clinic')),
  CONSTRAINT "access_invite_codes_max_uses_check"
    CHECK ("max_uses" >= 1 AND "max_uses" <= 100),
  CONSTRAINT "access_invite_codes_used_count_check"
    CHECK ("used_count" >= 0)
);

CREATE INDEX IF NOT EXISTS "access_invite_codes_created_at_idx"
  ON "access_invite_codes"("created_at" DESC);

CREATE TABLE IF NOT EXISTS "access_invite_redemptions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "invite_code_id" UUID NOT NULL,
  "professional_id" UUID NOT NULL,
  "redeemed_email" TEXT NOT NULL,
  "ip_hash" TEXT,
  "redeemed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "access_invite_redemptions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "access_invite_redemptions_invite_code_id_fkey"
    FOREIGN KEY ("invite_code_id")
    REFERENCES "access_invite_codes"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "access_invite_redemptions_professional_id_fkey"
    FOREIGN KEY ("professional_id")
    REFERENCES "professionals"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "access_invite_redemptions_invite_code_id_professional_id_key"
    UNIQUE ("invite_code_id", "professional_id")
);

CREATE INDEX IF NOT EXISTS "access_invite_redemptions_invite_code_id_redeemed_at_idx"
  ON "access_invite_redemptions"("invite_code_id", "redeemed_at" DESC);

CREATE TABLE IF NOT EXISTS "professional_credentials" (
  "professional_id" UUID NOT NULL,
  "password_hash" TEXT NOT NULL,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "professional_credentials_pkey" PRIMARY KEY ("professional_id"),
  CONSTRAINT "professional_credentials_professional_id_fkey"
    FOREIGN KEY ("professional_id")
    REFERENCES "professionals"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);
