-- Byte length of stored issued artifacts. Invoicey Drive reports it to Finder
-- before download; without it macOS lists 0-byte files.
-- Nullable: rows fill in at issue, on the first Drive download, or through
-- apps/web/scripts/backfill-artifact-byte-sizes.ts.

ALTER TABLE invoices
  ADD COLUMN IF NOT EXISTS pdf_byte_size integer;

ALTER TABLE invoices
  ADD COLUMN IF NOT EXISTS isdoc_byte_size integer;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'invoices_pdf_byte_size_positive'
  ) THEN
    ALTER TABLE invoices
      ADD CONSTRAINT invoices_pdf_byte_size_positive
      CHECK (pdf_byte_size IS NULL OR pdf_byte_size > 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'invoices_isdoc_byte_size_positive'
  ) THEN
    ALTER TABLE invoices
      ADD CONSTRAINT invoices_isdoc_byte_size_positive
      CHECK (isdoc_byte_size IS NULL OR isdoc_byte_size > 0);
  END IF;
END $$;
