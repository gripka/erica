-- CreateEnum
CREATE TYPE "CalendarProviderType" AS ENUM ('LOCAL', 'GOOGLE');

-- CreateEnum
CREATE TYPE "AvailabilityOverrideType" AS ENUM ('OPEN', 'BLOCK');

-- CreateEnum
CREATE TYPE "AppointmentStatus" AS ENUM ('CONFIRMED', 'CANCELLED', 'COMPLETED', 'NO_SHOW');

-- CreateEnum
CREATE TYPE "ChatState" AS ENUM ('IDLE', 'AWAITING_MENU_OPTION', 'SELECTING_DATE', 'SELECTING_TIME', 'CONFIRMING_NAME', 'MANAGING_APPOINTMENTS', 'CONFIRMING_CANCEL');

-- CreateTable
CREATE TABLE "professionals" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "whatsapp_instance" TEXT,
    "phone" TEXT,
    "timezone" TEXT NOT NULL DEFAULT 'America/Sao_Paulo',
    "session_duration_minutes" INTEGER NOT NULL DEFAULT 50,
    "buffer_minutes" INTEGER NOT NULL DEFAULT 10,
    "min_advance_hours" INTEGER NOT NULL DEFAULT 2,
    "is_booking_open" BOOLEAN NOT NULL DEFAULT true,
    "booking_open_until" DATE,
    "booking_window_days" INTEGER NOT NULL DEFAULT 30,
    "calendar_provider" "CalendarProviderType" NOT NULL DEFAULT 'LOCAL',
    "google_calendar_id" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "professionals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "availability_rules" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "professional_id" UUID NOT NULL,
    "day_of_week" SMALLINT NOT NULL,
    "start_time" VARCHAR(5) NOT NULL,
    "end_time" VARCHAR(5) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "availability_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "availability_overrides" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "professional_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "type" "AvailabilityOverrideType" NOT NULL,
    "start_time" VARCHAR(5),
    "end_time" VARCHAR(5),
    "reason" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "availability_overrides_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "patients" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "professional_id" UUID NOT NULL,
    "phone" TEXT NOT NULL,
    "name" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "patients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "appointments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "professional_id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "starts_at" TIMESTAMPTZ(3) NOT NULL,
    "ends_at" TIMESTAMPTZ(3) NOT NULL,
    "status" "AppointmentStatus" NOT NULL DEFAULT 'CONFIRMED',
    "external_event_id" TEXT,
    "cancelled_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "appointments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chat_sessions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "professional_id" UUID NOT NULL,
    "phone" TEXT NOT NULL,
    "state" "ChatState" NOT NULL DEFAULT 'IDLE',
    "context" JSONB NOT NULL DEFAULT '{}',
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "chat_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "professionals_slug_key" ON "professionals"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "professionals_whatsapp_instance_key" ON "professionals"("whatsapp_instance");

-- CreateIndex
CREATE INDEX "availability_rules_professional_id_day_of_week_is_active_idx" ON "availability_rules"("professional_id", "day_of_week", "is_active");

-- CreateIndex
CREATE INDEX "availability_overrides_professional_id_date_idx" ON "availability_overrides"("professional_id", "date");

-- CreateIndex
CREATE INDEX "patients_professional_id_idx" ON "patients"("professional_id");

-- CreateIndex
CREATE UNIQUE INDEX "patients_professional_id_phone_key" ON "patients"("professional_id", "phone");

-- CreateIndex
CREATE INDEX "appointments_professional_id_starts_at_status_idx" ON "appointments"("professional_id", "starts_at", "status");

-- CreateIndex
CREATE INDEX "appointments_professional_id_patient_id_status_idx" ON "appointments"("professional_id", "patient_id", "status");

-- CreateIndex
CREATE INDEX "chat_sessions_expires_at_idx" ON "chat_sessions"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "chat_sessions_professional_id_phone_key" ON "chat_sessions"("professional_id", "phone");

-- Partial Unique Index: prevents double booking on confirmed slots per professional
CREATE UNIQUE INDEX "uniq_appointments_confirmed_slot" ON "appointments" ("professional_id", "starts_at") WHERE "status" = 'CONFIRMED';

-- Check Constraints
ALTER TABLE "availability_rules" ADD CONSTRAINT "chk_availability_rules_day_of_week" CHECK ("day_of_week" BETWEEN 1 AND 7);
ALTER TABLE "availability_rules" ADD CONSTRAINT "chk_availability_rules_time_range" CHECK ("end_time" > "start_time");
ALTER TABLE "availability_overrides" ADD CONSTRAINT "chk_availability_overrides_time_range" CHECK (
    ("start_time" IS NULL AND "end_time" IS NULL AND "type" = 'BLOCK')
    OR ("start_time" IS NOT NULL AND "end_time" IS NOT NULL AND "end_time" > "start_time")
);
ALTER TABLE "appointments" ADD CONSTRAINT "chk_appointments_time_range" CHECK ("ends_at" > "starts_at");

-- AddForeignKey
ALTER TABLE "availability_rules" ADD CONSTRAINT "availability_rules_professional_id_fkey" FOREIGN KEY ("professional_id") REFERENCES "professionals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "availability_overrides" ADD CONSTRAINT "availability_overrides_professional_id_fkey" FOREIGN KEY ("professional_id") REFERENCES "professionals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patients" ADD CONSTRAINT "patients_professional_id_fkey" FOREIGN KEY ("professional_id") REFERENCES "professionals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_professional_id_fkey" FOREIGN KEY ("professional_id") REFERENCES "professionals"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_sessions" ADD CONSTRAINT "chat_sessions_professional_id_fkey" FOREIGN KEY ("professional_id") REFERENCES "professionals"("id") ON DELETE CASCADE ON UPDATE CASCADE;
