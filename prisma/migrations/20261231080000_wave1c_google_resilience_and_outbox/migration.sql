-- Wave 1C: Google Calendar resilience flags, appointment sync status, and integration_outbox table

ALTER TABLE "professionals"
  ADD COLUMN IF NOT EXISTS "google_needs_reconnect" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "google_last_sync_error" VARCHAR(80);

ALTER TABLE "appointments"
  ADD COLUMN IF NOT EXISTS "google_sync_status" VARCHAR(24) NOT NULL DEFAULT 'NOT_APPLICABLE',
  ADD COLUMN IF NOT EXISTS "google_sync_error" VARCHAR(80);

CREATE TABLE IF NOT EXISTS "integration_outbox" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "kind" VARCHAR(32) NOT NULL,
  "action" VARCHAR(64) NOT NULL,
  "professional_id" UUID,
  "appointment_id" UUID,
  "dedupe_key" VARCHAR(160),
  "payload" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "status" VARCHAR(16) NOT NULL DEFAULT 'PENDING',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "max_attempts" INTEGER NOT NULL DEFAULT 4,
  "next_run_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "last_error" VARCHAR(240),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "integration_outbox_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "integration_outbox_professional_id_fkey"
    FOREIGN KEY ("professional_id") REFERENCES "professionals"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "integration_outbox_appointment_id_fkey"
    FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id")
    ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "uq_integration_outbox_dedupe_key"
  ON "integration_outbox" ("dedupe_key")
  WHERE "dedupe_key" IS NOT NULL;

CREATE INDEX IF NOT EXISTS "idx_integration_outbox_due"
  ON "integration_outbox" ("status", "next_run_at", "created_at");

CREATE INDEX IF NOT EXISTS "idx_integration_outbox_prof"
  ON "integration_outbox" ("professional_id", "created_at");
