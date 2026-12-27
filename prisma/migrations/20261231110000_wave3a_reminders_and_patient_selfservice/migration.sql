CREATE TABLE IF NOT EXISTS "appointment_reminder_logs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "appointment_id" UUID NOT NULL,
  "professional_id" UUID NOT NULL,
  "channel" VARCHAR(16) NOT NULL,
  "window_key" VARCHAR(16) NOT NULL,
  "status" VARCHAR(16) NOT NULL DEFAULT 'QUEUED',
  "sent_at" TIMESTAMPTZ(3),
  "error_code" VARCHAR(120),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "appointment_reminder_logs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "appointment_reminder_logs_appointment_id_fkey"
    FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "appointment_reminder_logs_professional_id_fkey"
    FOREIGN KEY ("professional_id") REFERENCES "professionals"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "appointment_reminder_logs_appointment_id_channel_window_key_key"
  ON "appointment_reminder_logs"("appointment_id", "channel", "window_key");
CREATE INDEX IF NOT EXISTS "appointment_reminder_logs_professional_id_created_at_idx"
  ON "appointment_reminder_logs"("professional_id", "created_at");
CREATE INDEX IF NOT EXISTS "appointment_reminder_logs_appointment_id_created_at_idx"
  ON "appointment_reminder_logs"("appointment_id", "created_at");

CREATE TABLE IF NOT EXISTS "appointment_action_tokens" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "appointment_id" UUID NOT NULL,
  "token_hash" VARCHAR(64) NOT NULL,
  "expires_at" TIMESTAMPTZ(3) NOT NULL,
  "revoked_at" TIMESTAMPTZ(3),
  "last_used_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "appointment_action_tokens_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "appointment_action_tokens_appointment_id_fkey"
    FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "appointment_action_tokens_token_hash_key"
  ON "appointment_action_tokens"("token_hash");
CREATE INDEX IF NOT EXISTS "appointment_action_tokens_appointment_id_revoked_at_idx"
  ON "appointment_action_tokens"("appointment_id", "revoked_at");
CREATE INDEX IF NOT EXISTS "appointment_action_tokens_expires_at_idx"
  ON "appointment_action_tokens"("expires_at");
