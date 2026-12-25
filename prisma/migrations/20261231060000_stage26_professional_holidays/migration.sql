CREATE TABLE IF NOT EXISTS "professional_holidays" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "professional_id" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "scope" TEXT NOT NULL,
  "uf" VARCHAR(2),
  "city_name" TEXT,
  "date" VARCHAR(10),
  "month_day" VARCHAR(5),
  "is_recurring_annual" BOOLEAN NOT NULL DEFAULT true,
  "is_blocked" BOOLEAN NOT NULL DEFAULT true,
  "is_hidden" BOOLEAN NOT NULL DEFAULT false,
  "source_key" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT "professional_holidays_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "professional_holidays_professional_id_fkey"
    FOREIGN KEY ("professional_id") REFERENCES "professionals"("id") ON DELETE CASCADE,
  CONSTRAINT "chk_professional_holidays_scope"
    CHECK ("scope" IN ('national', 'state', 'municipal', 'custom')),
  CONSTRAINT "chk_professional_holidays_date_or_month_day"
    CHECK ("date" IS NOT NULL OR "month_day" IS NOT NULL)
);

CREATE UNIQUE INDEX IF NOT EXISTS "uq_professional_holidays_prof_source"
  ON "professional_holidays" ("professional_id", "source_key");

CREATE INDEX IF NOT EXISTS "idx_professional_holidays_prof_scope"
  ON "professional_holidays" ("professional_id", "scope", "is_hidden");
