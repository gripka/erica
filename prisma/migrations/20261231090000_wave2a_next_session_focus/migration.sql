ALTER TABLE "clinical_evolutions"
  ADD COLUMN IF NOT EXISTS "next_session_focus_ciphertext" TEXT NULL;
