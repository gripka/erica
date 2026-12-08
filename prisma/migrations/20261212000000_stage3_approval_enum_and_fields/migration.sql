-- Add PENDING status to AppointmentStatus enum (committed before partial index references it)
ALTER TYPE "AppointmentStatus" ADD VALUE IF NOT EXISTS 'PENDING';

-- Add booking approval preference to professionals
ALTER TABLE "professionals"
  ADD COLUMN IF NOT EXISTS "require_booking_approval" BOOLEAN NOT NULL DEFAULT true;

-- Add optional notes and rejection reason to appointments
ALTER TABLE "appointments"
  ADD COLUMN IF NOT EXISTS "notes" TEXT,
  ADD COLUMN IF NOT EXISTS "rejection_reason" TEXT;
