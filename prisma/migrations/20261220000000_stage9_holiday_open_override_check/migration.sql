ALTER TABLE "availability_overrides"
DROP CONSTRAINT IF EXISTS "chk_availability_overrides_time_range";

ALTER TABLE "availability_overrides"
ADD CONSTRAINT "chk_availability_overrides_time_range" CHECK (
  ("start_time" IS NULL AND "end_time" IS NULL)
  OR ("start_time" IS NOT NULL AND "end_time" IS NOT NULL AND "end_time" > "start_time")
);
