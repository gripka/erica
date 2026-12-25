-- Stage 17: Subscriptions, Entitlements & Subscription Audit Logs (Etapa 1)
-- Safe, backward-compatible migration: backfills all existing professionals as solo/active/manual.

CREATE TABLE "subscriptions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "professional_id" UUID,
  "plan_tier" TEXT NOT NULL DEFAULT 'solo',
  "status" TEXT NOT NULL DEFAULT 'active',
  "billing_source" TEXT NOT NULL DEFAULT 'manual',
  "current_period_end" TIMESTAMPTZ(3),
  "grace_until" TIMESTAMPTZ(3),
  "manual_lock_until" TIMESTAMPTZ(3),
  "entitlement_overrides" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "external_provider" TEXT,
  "external_customer_id" TEXT,
  "external_subscription_id" TEXT,
  "admin_note" TEXT,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "subscriptions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "subscriptions_plan_tier_check"
    CHECK ("plan_tier" IN ('solo', 'shared_room', 'clinic')),
  CONSTRAINT "subscriptions_status_check"
    CHECK ("status" IN ('trialing', 'active', 'past_due', 'paused', 'canceled')),
  CONSTRAINT "subscriptions_billing_source_check"
    CHECK ("billing_source" IN ('manual', 'gateway')),
  CONSTRAINT "subscriptions_professional_id_fkey"
    FOREIGN KEY ("professional_id") REFERENCES "professionals"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "uq_subscriptions_professional"
  ON "subscriptions"("professional_id")
  WHERE "professional_id" IS NOT NULL;

CREATE INDEX "subscriptions_status_plan_tier_idx"
  ON "subscriptions"("status", "plan_tier");

CREATE TABLE "subscription_audit_logs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "subscription_id" UUID NOT NULL,
  "actor_source" TEXT NOT NULL,
  "actor_user_id" UUID,
  "reason" TEXT NOT NULL,
  "before_json" JSONB NOT NULL,
  "after_json" JSONB NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "subscription_audit_logs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "subscription_audit_logs_actor_source_check"
    CHECK ("actor_source" IN ('admin', 'gateway', 'system')),
  CONSTRAINT "subscription_audit_logs_subscription_id_fkey"
    FOREIGN KEY ("subscription_id") REFERENCES "subscriptions"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "subscription_audit_logs_actor_user_id_fkey"
    FOREIGN KEY ("actor_user_id") REFERENCES "professionals"("id")
    ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "subscription_audit_logs_subscription_id_created_at_idx"
  ON "subscription_audit_logs"("subscription_id", "created_at" DESC);

-- Backfill: ensure every existing professional gets an active solo manual subscription
INSERT INTO "subscriptions" (
  "professional_id",
  "plan_tier",
  "status",
  "billing_source",
  "entitlement_overrides"
)
SELECT
  p."id",
  'solo',
  'active',
  'manual',
  '{}'::jsonb
FROM "professionals" p
WHERE NOT EXISTS (
  SELECT 1
  FROM "subscriptions" s
  WHERE s."professional_id" = p."id"
);
