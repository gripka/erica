-- Add Google Calendar reminder preferences and patient invite setting to professionals
ALTER TABLE "professionals"
  ADD COLUMN IF NOT EXISTS "google_calendar_reminders" JSONB,
  ADD COLUMN IF NOT EXISTS "invite_patient_to_google_event" BOOLEAN NOT NULL DEFAULT false;
