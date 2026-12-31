-- Migration #43: Professional optional CPF/CNPJ (tax_document) for receipts
ALTER TABLE "professionals"
  ADD COLUMN IF NOT EXISTS "tax_document" VARCHAR(20);
