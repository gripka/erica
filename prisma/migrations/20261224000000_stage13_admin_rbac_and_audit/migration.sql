-- Stage 13: Admin Panel RBAC, Account Approval Status, Platform Settings & Audit Logs
-- Safe, backward-compatible migration: all existing accounts default to role='professional' and account_status='active'.

ALTER TABLE "professionals"
  ADD COLUMN "role" VARCHAR(20) NOT NULL DEFAULT 'professional',
  ADD COLUMN "account_status" VARCHAR(24) NOT NULL DEFAULT 'active',
  ADD COLUMN "approved_at" TIMESTAMPTZ(3),
  ADD COLUMN "approved_by" UUID;

ALTER TABLE "professionals"
  ADD CONSTRAINT "professionals_role_check"
    CHECK ("role" IN ('professional', 'admin')),
  ADD CONSTRAINT "professionals_account_status_check"
    CHECK ("account_status" IN ('active', 'pending_approval', 'suspended')),
  ADD CONSTRAINT "professionals_approved_by_fkey"
    FOREIGN KEY ("approved_by") REFERENCES "professionals"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "professionals_role_account_status_idx"
  ON "professionals"("role", "account_status");

CREATE INDEX "professionals_account_status_created_at_idx"
  ON "professionals"("account_status", "created_at" DESC);

CREATE TABLE "platform_settings" (
  "key" VARCHAR(64) NOT NULL,
  "bool_value" BOOLEAN NOT NULL DEFAULT false,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_by" UUID,
  CONSTRAINT "platform_settings_pkey" PRIMARY KEY ("key"),
  CONSTRAINT "platform_settings_updated_by_fkey"
    FOREIGN KEY ("updated_by") REFERENCES "professionals"("id")
    ON DELETE SET NULL ON UPDATE CASCADE
);

INSERT INTO "platform_settings" ("key", "bool_value")
VALUES ('require_manual_approval', false)
ON CONFLICT ("key") DO NOTHING;

CREATE TABLE "admin_audit_logs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "admin_user_id" UUID,
  "action" VARCHAR(64) NOT NULL,
  "target_professional_id" UUID,
  "target_email" VARCHAR(255),
  "metadata" JSONB,
  "ip_masked" VARCHAR(64),
  "user_agent_summary" VARCHAR(160),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "admin_audit_logs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "admin_audit_logs_action_check"
    CHECK ("action" IN (
      'grant_admin',
      'revoke_admin',
      'approve_account',
      'suspend_account',
      'reactivate_account',
      'toggle_manual_approval'
    )),
  CONSTRAINT "admin_audit_logs_admin_user_id_fkey"
    FOREIGN KEY ("admin_user_id") REFERENCES "professionals"("id")
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "admin_audit_logs_target_professional_id_fkey"
    FOREIGN KEY ("target_professional_id") REFERENCES "professionals"("id")
    ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "admin_audit_logs_created_at_idx"
  ON "admin_audit_logs"("created_at" DESC);

CREATE INDEX "admin_audit_logs_admin_user_id_created_at_idx"
  ON "admin_audit_logs"("admin_user_id", "created_at" DESC);

CREATE INDEX "admin_audit_logs_target_professional_id_idx"
  ON "admin_audit_logs"("target_professional_id");
