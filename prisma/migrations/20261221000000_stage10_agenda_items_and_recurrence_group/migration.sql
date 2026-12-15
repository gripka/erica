-- CreateEnum
CREATE TYPE "AgendaItemCategory" AS ENUM ('PERSONAL', 'ADMIN', 'REMINDER');

-- AlterTable
ALTER TABLE "appointments" ADD COLUMN "recurrence_group_id" UUID;

-- CreateTable
CREATE TABLE "agenda_items" (
    "id" UUID NOT NULL,
    "professional_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "category" "AgendaItemCategory" NOT NULL DEFAULT 'PERSONAL',
    "start_at" TIMESTAMPTZ(3) NOT NULL,
    "end_at" TIMESTAMPTZ(3) NOT NULL,
    "all_day" BOOLEAN NOT NULL DEFAULT false,
    "blocks_availability" BOOLEAN NOT NULL DEFAULT false,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "patient_id" UUID,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "agenda_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "appointments_professional_id_recurrence_group_id_starts_at_idx" ON "appointments"("professional_id", "recurrence_group_id", "starts_at");

-- CreateIndex
CREATE INDEX "agenda_items_professional_id_start_at_idx" ON "agenda_items"("professional_id", "start_at");

-- CreateIndex
CREATE INDEX "agenda_items_professional_id_blocks_availability_start_at_end_at_idx" ON "agenda_items"("professional_id", "blocks_availability", "start_at", "end_at");

-- CreateIndex
CREATE INDEX "clinical_evolutions_professional_id_appointment_id_idx" ON "clinical_evolutions"("professional_id", "appointment_id");

-- AddForeignKey
ALTER TABLE "agenda_items" ADD CONSTRAINT "agenda_items_professional_id_fkey" FOREIGN KEY ("professional_id") REFERENCES "professionals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agenda_items" ADD CONSTRAINT "agenda_items_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE SET NULL ON UPDATE CASCADE;
