BEGIN;
ALTER TABLE public.tenant_assets DROP CONSTRAINT tenant_assets_mime_check,
  ADD CONSTRAINT tenant_assets_mime_check CHECK (mime IN ('image/jpeg', 'image/png', 'image/webp', 'application/pdf'));
COMMIT;
