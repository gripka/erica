-- Additive migration #41: Pricing simulator profile & price adjustment governance log

CREATE TABLE IF NOT EXISTS "professional_pricing_profiles" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "professional_id" UUID NOT NULL,
  "fixed_costs_cents" INTEGER NOT NULL DEFAULT 0,
  "fixed_costs_breakdown" JSONB,
  "desired_net_income_cents" INTEGER NOT NULL DEFAULT 0,
  "tax_rate_bps" INTEGER NOT NULL DEFAULT 1500,
  "weekly_clinical_hours" INTEGER NOT NULL DEFAULT 25,
  "session_duration_minutes" INTEGER NOT NULL DEFAULT 50,
  "non_clinical_minutes_per_session" INTEGER NOT NULL DEFAULT 15,
  "working_months_per_year" INTEGER NOT NULL DEFAULT 11,
  "target_paid_months_per_year" INTEGER NOT NULL DEFAULT 13,
  "custom_loss_rate_bps" INTEGER,
  "region_code" VARCHAR(32),
  "region_label" VARCHAR(120),
  "local_avg_salary_cents" INTEGER NOT NULL DEFAULT 320000,
  "audience_income_multiplier_bps" INTEGER NOT NULL DEFAULT 15000,
  "therapy_income_share_bps" INTEGER NOT NULL DEFAULT 1000,
  "social_income_share_bps" INTEGER NOT NULL DEFAULT 500,
  "social_slots_count" INTEGER NOT NULL DEFAULT 2,
  "manual_online_weight_bps" INTEGER,
  "inflation_index" VARCHAR(24) NOT NULL DEFAULT 'IPCA_12M',
  "custom_inflation_bps" INTEGER NOT NULL DEFAULT 480,
  "rounding_step_cents" INTEGER NOT NULL DEFAULT 500,
  "default_notice_days" INTEGER NOT NULL DEFAULT 30,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "professional_pricing_profiles_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "professional_pricing_profiles_professional_id_key" UNIQUE ("professional_id"),
  CONSTRAINT "professional_pricing_profiles_professional_id_fkey"
    FOREIGN KEY ("professional_id") REFERENCES "professionals"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "price_adjustment_logs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "professional_id" UUID NOT NULL,
  "scope" VARCHAR(16) NOT NULL,
  "patient_id" UUID,
  "previous_price_cents" INTEGER,
  "new_price_cents" INTEGER NOT NULL,
  "delta_bps" INTEGER,
  "basis" VARCHAR(32) NOT NULL,
  "basis_note" VARCHAR(240),
  "status" VARCHAR(16) NOT NULL DEFAULT 'APPLIED',
  "effective_from" VARCHAR(10) NOT NULL,
  "applied_at" TIMESTAMPTZ(3),
  "notified_at" TIMESTAMPTZ(3),
  "updated_appointments_count" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "price_adjustment_logs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "price_adjustment_logs_professional_id_fkey"
    FOREIGN KEY ("professional_id") REFERENCES "professionals"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "price_adjustment_logs_patient_id_fkey"
    FOREIGN KEY ("patient_id") REFERENCES "patients"("id")
    ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "idx_price_adj_prof_created"
  ON "price_adjustment_logs"("professional_id", "created_at" DESC);

CREATE INDEX IF NOT EXISTS "idx_price_adj_prof_patient_eff"
  ON "price_adjustment_logs"("professional_id", "patient_id", "effective_from" DESC);
