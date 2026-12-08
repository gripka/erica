-- AlterEnum
ALTER TYPE "ChatState" ADD VALUE IF NOT EXISTS 'AWAITING_REMINDER_RESPONSE';

-- AlterTable: rename external_event_id -> google_event_id and add reminder/presence columns
ALTER TABLE "appointments" RENAME COLUMN "external_event_id" TO "google_event_id";

ALTER TABLE "appointments"
  ADD COLUMN "reminder_sent_at" TIMESTAMPTZ(3),
  ADD COLUMN "presence_confirmed_at" TIMESTAMPTZ(3);

-- CreateIndex
CREATE INDEX "appointments_status_reminder_sent_at_starts_at_idx"
  ON "appointments"("status", "reminder_sent_at", "starts_at");

CREATE INDEX "idx_appointments_pending_reminders"
  ON "appointments"("starts_at")
  WHERE "status" = 'CONFIRMED' AND "reminder_sent_at" IS NULL;
