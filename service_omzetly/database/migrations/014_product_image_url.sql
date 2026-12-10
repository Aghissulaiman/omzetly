-- Product image (stored in Supabase Storage; we persist the public URL).

BEGIN;

SET search_path TO app, public;

ALTER TABLE products
  ADD COLUMN IF NOT EXISTS image_url text;

COMMIT;
