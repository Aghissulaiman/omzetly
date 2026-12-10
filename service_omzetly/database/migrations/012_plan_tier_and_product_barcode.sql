-- Feature tier (LITE / ADVANCE) and scannable product barcodes.

BEGIN;

SET search_path TO app, public;

-- ─── Tenant feature tier ──────────────────────────────────────────────────────
-- This flag is independent from the paid subscription plan. It controls which
-- application menus and modules are exposed for a tenant.

ALTER TABLE tenants
  ADD COLUMN IF NOT EXISTS plan_tier text NOT NULL DEFAULT 'lite';

ALTER TABLE tenants DROP CONSTRAINT IF EXISTS tenants_plan_tier_check;
ALTER TABLE tenants
  ADD CONSTRAINT tenants_plan_tier_check CHECK (plan_tier IN ('lite', 'advance'));

-- Existing tenants keep every menu they had before this feature shipped.
-- New tenants (inserted without an explicit value) start on the LITE tier.
UPDATE tenants SET plan_tier = 'advance' WHERE plan_tier = 'lite';

-- ─── Product barcode ──────────────────────────────────────────────────────────

ALTER TABLE products
  ADD COLUMN IF NOT EXISTS barcode text;

-- Give existing products a stable, unique barcode. Prefer the SKU when one is
-- available; otherwise derive the value from the row id.
UPDATE products
SET barcode = COALESCE(
  NULLIF(btrim(sku), ''),
  'BR' || upper(replace(id::text, '-', ''))
)
WHERE barcode IS NULL OR btrim(barcode) = '';

CREATE UNIQUE INDEX IF NOT EXISTS products_tenant_barcode_uq
  ON products(tenant_id, barcode)
  WHERE barcode IS NOT NULL;

CREATE INDEX IF NOT EXISTS products_tenant_barcode_idx
  ON products(tenant_id, barcode);

COMMIT;
