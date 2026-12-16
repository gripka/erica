-- AlterTable
ALTER TABLE "professionals" ADD COLUMN "charge_no_show_by_default" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "patients" ADD COLUMN "financial_responsible_cpf" TEXT;

-- AlterTable
ALTER TABLE "appointments" ADD COLUMN "patient_package_id" UUID;

-- CreateTable
CREATE TABLE "evolution_templates" (
    "id" UUID NOT NULL,
    "professional_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'CUSTOM',
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "evolution_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "patient_intake_tokens" (
    "id" UUID NOT NULL,
    "professional_id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "token_hash" VARCHAR(64) NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "used_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "patient_intake_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "patient_packages" (
    "id" UUID NOT NULL,
    "professional_id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "name" TEXT NOT NULL DEFAULT 'Pacote de sessões',
    "total_sessions" INTEGER NOT NULL,
    "used_sessions" INTEGER NOT NULL DEFAULT 0,
    "total_price_cents" INTEGER NOT NULL,
    "payment_status" TEXT NOT NULL DEFAULT 'PENDING',
    "payment_method" TEXT,
    "paid_at" TIMESTAMPTZ(3),
    "notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "patient_packages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "appointments_professional_id_patient_package_id_idx" ON "appointments"("professional_id", "patient_package_id");

-- CreateIndex
CREATE INDEX "evolution_templates_professional_id_is_default_idx" ON "evolution_templates"("professional_id", "is_default");

-- CreateIndex
CREATE UNIQUE INDEX "patient_intake_tokens_token_hash_key" ON "patient_intake_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "patient_intake_tokens_professional_id_patient_id_idx" ON "patient_intake_tokens"("professional_id", "patient_id");

-- CreateIndex
CREATE INDEX "patient_intake_tokens_expires_at_idx" ON "patient_intake_tokens"("expires_at");

-- CreateIndex
CREATE INDEX "patient_packages_professional_id_patient_id_status_idx" ON "patient_packages"("professional_id", "patient_id", "status");

-- AddForeignKey
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_patient_package_id_fkey" FOREIGN KEY ("patient_package_id") REFERENCES "patient_packages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evolution_templates" ADD CONSTRAINT "evolution_templates_professional_id_fkey" FOREIGN KEY ("professional_id") REFERENCES "professionals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_intake_tokens" ADD CONSTRAINT "patient_intake_tokens_professional_id_fkey" FOREIGN KEY ("professional_id") REFERENCES "professionals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_intake_tokens" ADD CONSTRAINT "patient_intake_tokens_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_packages" ADD CONSTRAINT "patient_packages_professional_id_fkey" FOREIGN KEY ("professional_id") REFERENCES "professionals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_packages" ADD CONSTRAINT "patient_packages_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE CASCADE ON UPDATE CASCADE;
