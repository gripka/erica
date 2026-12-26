-- Wave 1A: Database integrity, anti-overlap exclusion lock for professionals, and idempotency_keys table

CREATE EXTENSION IF NOT EXISTS btree_gist;

-- Atomic anti-overlap exclusion lock per professional (half-open interval [) so back-to-back sessions never collide)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'appointments_professional_time_excl'
  ) THEN
    ALTER TABLE "appointments"
      ADD CONSTRAINT "appointments_professional_time_excl"
      EXCLUDE USING gist (
        "professional_id" WITH =,
        tstzrange("starts_at", "ends_at", '[)') WITH &&
      )
      WHERE ("status" IN ('PENDING'::"AppointmentStatus", 'CONFIRMED'::"AppointmentStatus"));
  END IF;
END $$;

-- Idempotency keys table for critical POST endpoints
CREATE TABLE IF NOT EXISTS "idempotency_keys" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "scope" VARCHAR(120) NOT NULL,
  "actor_key" VARCHAR(120) NOT NULL,
  "idempotency_key" VARCHAR(128) NOT NULL,
  "request_hash" VARCHAR(64) NOT NULL,
  "status" VARCHAR(16) NOT NULL DEFAULT 'IN_PROGRESS',
  "status_code" INTEGER,
  "response_body" JSONB,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expires_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "idempotency_keys_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "uq_idempotency_scope_actor_key" UNIQUE ("scope", "actor_key", "idempotency_key")
);

CREATE INDEX IF NOT EXISTS "idx_idempotency_keys_expires_at"
  ON "idempotency_keys" ("expires_at");
