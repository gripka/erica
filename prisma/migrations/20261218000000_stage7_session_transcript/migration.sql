-- Add encrypted session transcript column to appointments
ALTER TABLE "appointments" ADD COLUMN IF NOT EXISTS "session_transcript" TEXT;
