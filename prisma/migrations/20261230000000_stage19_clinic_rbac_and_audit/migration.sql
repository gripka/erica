-- Stage 19: Clinic RBAC (owner, admin, psychologist, receptionist), permissions, and clinic_audit_logs

ALTER TABLE "clinic_members"
  DROP CONSTRAINT IF EXISTS "clinic_members_role_check";

ALTER TABLE "clinic_members"
  ADD CONSTRAINT "clinic_members_role_check"
  CHECK ("role" IN ('owner', 'admin', 'psychologist', 'receptionist'));

ALTER TABLE "clinic_members"
  ADD COLUMN IF NOT EXISTS "can_manage_finance" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "can_manage_all_agendas" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "clinic_invites"
  DROP CONSTRAINT IF EXISTS "clinic_invites_role_check";

ALTER TABLE "clinic_invites"
  ADD CONSTRAINT "clinic_invites_role_check"
  CHECK ("role" IN ('owner', 'admin', 'psychologist', 'receptionist'));

ALTER TABLE "clinic_invites"
  ADD COLUMN IF NOT EXISTS "can_manage_finance" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "can_manage_all_agendas" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS "clinic_audit_logs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "clinic_id" UUID NOT NULL,
  "actor_user_id" UUID,
  "target_professional_id" UUID,
  "entity_type" TEXT NOT NULL,
  "entity_id" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "metadata_json" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "clinic_audit_logs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "clinic_audit_logs_clinic_id_fkey"
    FOREIGN KEY ("clinic_id")
    REFERENCES "clinics"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "clinic_audit_logs_actor_user_id_fkey"
    FOREIGN KEY ("actor_user_id")
    REFERENCES "professionals"("id")
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "clinic_audit_logs_target_professional_id_fkey"
    FOREIGN KEY ("target_professional_id")
    REFERENCES "professionals"("id")
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "clinic_audit_logs_entity_type_check"
    CHECK ("entity_type" IN ('appointment', 'booking_request', 'payment', 'room', 'member'))
);

CREATE INDEX IF NOT EXISTS "clinic_audit_logs_clinic_id_created_at_idx"
  ON "clinic_audit_logs"("clinic_id", "created_at" DESC);
