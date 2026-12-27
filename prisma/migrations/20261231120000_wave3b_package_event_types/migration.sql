-- Onda 3B: Expand patient_package_events_event_type_check to allow idempotent reversal/revoke events
ALTER TABLE "patient_package_events"
  DROP CONSTRAINT IF EXISTS "patient_package_events_event_type_check";

ALTER TABLE "patient_package_events"
  ADD CONSTRAINT "patient_package_events_event_type_check"
  CHECK ("event_type" IN (
    'consume',
    'credit_grant',
    'credit_use',
    'manual_adjust',
    'refund',
    'session_refund',
    'credit_refund',
    'credit_revoke'
  ));
