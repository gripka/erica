CREATE TABLE "operational_insights_cache" (
  "professional_id" UUID NOT NULL,
  "scope" VARCHAR(24) NOT NULL,
  "period_key" VARCHAR(32) NOT NULL,
  "metrics_hash" VARCHAR(64) NOT NULL,
  "headline" TEXT NOT NULL,
  "highlights_json" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "actions_json" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "source" VARCHAR(16) NOT NULL DEFAULT 'local',
  "provider" VARCHAR(24),
  "generated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "last_ai_at" TIMESTAMPTZ(3),
  CONSTRAINT "operational_insights_cache_pkey" PRIMARY KEY ("professional_id", "scope", "period_key"),
  CONSTRAINT "operational_insights_cache_scope_check" CHECK ("scope" IN ('today', 'finance', 'occupancy')),
  CONSTRAINT "operational_insights_cache_source_check" CHECK ("source" IN ('ai', 'local')),
  CONSTRAINT "operational_insights_cache_professional_id_fkey"
    FOREIGN KEY ("professional_id") REFERENCES "professionals"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "operational_insights_cache_prof_scope_idx"
  ON "operational_insights_cache"("professional_id", "scope", "generated_at");
