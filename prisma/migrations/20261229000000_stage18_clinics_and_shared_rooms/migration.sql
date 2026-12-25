-- Stage 18: Clinics, Shared Rooms, Members, Invites, Workspace Subscriptions & btree_gist Exclusion Lock

CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE IF NOT EXISTS "clinics" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "name" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "owner_professional_id" UUID NOT NULL,
  "billing_mode" TEXT NOT NULL DEFAULT 'workspace_covers_members',
  "show_colleague_name_on_busy" BOOLEAN NOT NULL DEFAULT false,
  "turnaround_minutes" INTEGER NOT NULL DEFAULT 0,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "clinics_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "clinics_slug_key" UNIQUE ("slug"),
  CONSTRAINT "clinics_owner_professional_id_fkey"
    FOREIGN KEY ("owner_professional_id")
    REFERENCES "professionals"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "clinics_billing_mode_check"
    CHECK ("billing_mode" IN ('workspace_covers_members', 'individual_plus_addon')),
  CONSTRAINT "clinics_turnaround_minutes_check"
    CHECK ("turnaround_minutes" >= 0 AND "turnaround_minutes" <= 60)
);

CREATE INDEX IF NOT EXISTS "clinics_owner_professional_id_idx"
  ON "clinics"("owner_professional_id");

CREATE TABLE IF NOT EXISTS "clinic_rooms" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "clinic_id" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "color_hex" TEXT NOT NULL DEFAULT '#134a31',
  "description" TEXT,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "clinic_rooms_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "clinic_rooms_clinic_id_fkey"
    FOREIGN KEY ("clinic_id")
    REFERENCES "clinics"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "clinic_rooms_clinic_id_is_active_sort_order_idx"
  ON "clinic_rooms"("clinic_id", "is_active", "sort_order");

CREATE TABLE IF NOT EXISTS "clinic_members" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "clinic_id" UUID NOT NULL,
  "professional_id" UUID NOT NULL,
  "role" TEXT NOT NULL DEFAULT 'psychologist',
  "default_room_id" UUID,
  "status" TEXT NOT NULL DEFAULT 'active',
  "joined_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "clinic_members_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "clinic_members_clinic_id_professional_id_key" UNIQUE ("clinic_id", "professional_id"),
  CONSTRAINT "clinic_members_clinic_id_fkey"
    FOREIGN KEY ("clinic_id")
    REFERENCES "clinics"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "clinic_members_professional_id_fkey"
    FOREIGN KEY ("professional_id")
    REFERENCES "professionals"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "clinic_members_default_room_id_fkey"
    FOREIGN KEY ("default_room_id")
    REFERENCES "clinic_rooms"("id")
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "clinic_members_role_check"
    CHECK ("role" IN ('owner', 'psychologist')),
  CONSTRAINT "clinic_members_status_check"
    CHECK ("status" IN ('active', 'inactive'))
);

CREATE INDEX IF NOT EXISTS "clinic_members_professional_id_status_idx"
  ON "clinic_members"("professional_id", "status");

CREATE TABLE IF NOT EXISTS "clinic_invites" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "clinic_id" UUID NOT NULL,
  "email" TEXT NOT NULL,
  "role" TEXT NOT NULL DEFAULT 'psychologist',
  "token_hash" TEXT NOT NULL,
  "invited_by_id" UUID NOT NULL,
  "expires_at" TIMESTAMPTZ(3) NOT NULL,
  "accepted_at" TIMESTAMPTZ(3),
  "revoked_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "clinic_invites_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "clinic_invites_token_hash_key" UNIQUE ("token_hash"),
  CONSTRAINT "clinic_invites_clinic_id_fkey"
    FOREIGN KEY ("clinic_id")
    REFERENCES "clinics"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "clinic_invites_invited_by_id_fkey"
    FOREIGN KEY ("invited_by_id")
    REFERENCES "professionals"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "clinic_invites_role_check"
    CHECK ("role" IN ('owner', 'psychologist'))
);

CREATE INDEX IF NOT EXISTS "clinic_invites_clinic_id_expires_at_idx"
  ON "clinic_invites"("clinic_id", "expires_at");

-- Subscriptions: add nullable clinic_id mutually exclusive with professional_id
ALTER TABLE "subscriptions"
  ADD COLUMN IF NOT EXISTS "clinic_id" UUID;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'subscriptions_clinic_id_fkey'
  ) THEN
    ALTER TABLE "subscriptions"
      ADD CONSTRAINT "subscriptions_clinic_id_fkey"
      FOREIGN KEY ("clinic_id")
      REFERENCES "clinics"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "uq_subscriptions_clinic"
  ON "subscriptions"("clinic_id")
  WHERE "clinic_id" IS NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'subscriptions_owner_xor_check'
  ) THEN
    ALTER TABLE "subscriptions"
      ADD CONSTRAINT "subscriptions_owner_xor_check"
      CHECK (((professional_id IS NOT NULL)::int + (clinic_id IS NOT NULL)::int) = 1);
  END IF;
END $$;

-- Appointments: link optional physical room and clinic workspace
ALTER TABLE "appointments"
  ADD COLUMN IF NOT EXISTS "room_id" UUID,
  ADD COLUMN IF NOT EXISTS "clinic_id" UUID;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'appointments_room_id_fkey'
  ) THEN
    ALTER TABLE "appointments"
      ADD CONSTRAINT "appointments_room_id_fkey"
      FOREIGN KEY ("room_id")
      REFERENCES "clinic_rooms"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'appointments_clinic_id_fkey'
  ) THEN
    ALTER TABLE "appointments"
      ADD CONSTRAINT "appointments_clinic_id_fkey"
      FOREIGN KEY ("clinic_id")
      REFERENCES "clinics"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "appointments_room_id_starts_at_ends_at_idx"
  ON "appointments"("room_id", "starts_at", "ends_at");

CREATE INDEX IF NOT EXISTS "appointments_clinic_id_starts_at_idx"
  ON "appointments"("clinic_id", "starts_at");

-- Atomic physical room overlap exclusion lock (half-open interval [) so 14:00-14:50 and 14:50-15:40 never collide)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'appointments_room_time_excl'
  ) THEN
    ALTER TABLE "appointments"
      ADD CONSTRAINT "appointments_room_time_excl"
      EXCLUDE USING gist (
        "room_id" WITH =,
        tstzrange("starts_at", "ends_at", '[)') WITH &&
      )
      WHERE (
        "room_id" IS NOT NULL
        AND "status" IN ('PENDING'::"AppointmentStatus", 'CONFIRMED'::"AppointmentStatus", 'COMPLETED'::"AppointmentStatus")
      );
  END IF;
END $$;
