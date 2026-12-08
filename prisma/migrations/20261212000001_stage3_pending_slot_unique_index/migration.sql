-- Replace confirmed-only slot uniqueness with active (PENDING + CONFIRMED) slot uniqueness
DROP INDEX IF EXISTS "uniq_appointments_confirmed_slot";
CREATE UNIQUE INDEX "uniq_appointments_active_slot"
  ON "appointments" ("professional_id", "starts_at")
  WHERE "status" IN ('PENDING', 'CONFIRMED');
