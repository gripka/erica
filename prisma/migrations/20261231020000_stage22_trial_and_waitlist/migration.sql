-- Stage 22: Subscription trial_started_at tracking and early-access waitlist requests

ALTER TABLE "subscriptions"
  ADD COLUMN IF NOT EXISTS "trial_started_at" TIMESTAMPTZ(3);

UPDATE "subscriptions"
SET "trial_started_at" = "created_at"
WHERE "status" = 'trialing' AND "trial_started_at" IS NULL;

CREATE TABLE IF NOT EXISTS "access_waitlist_requests" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "desired_plan_tier" TEXT NOT NULL DEFAULT 'solo',
  "note" TEXT,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "access_waitlist_requests_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "access_waitlist_requests_plan_tier_check"
    CHECK ("desired_plan_tier" IN ('solo', 'shared_room', 'clinic')),
  CONSTRAINT "access_waitlist_requests_status_check"
    CHECK ("status" IN ('pending', 'invited', 'dismissed'))
);

CREATE INDEX IF NOT EXISTS "access_waitlist_requests_status_created_at_idx"
  ON "access_waitlist_requests"("status", "created_at" DESC);

CREATE INDEX IF NOT EXISTS "access_waitlist_requests_email_idx"
  ON "access_waitlist_requests"("email");
