-- Store a manual cost price (HPP) for every product. Products that already have
-- a recipe get an initial cost from their ingredient composition so the demo
-- data and existing tenants do not start at zero.

BEGIN;

SET search_path TO app, public;

ALTER TABLE products
  ADD COLUMN IF NOT EXISTS cost_price numeric(14,2) NOT NULL DEFAULT 0
  CHECK (cost_price >= 0);

DO $$
DECLARE
  t uuid;
BEGIN
  FOR t IN SELECT id FROM app.tenants LOOP
    PERFORM set_config('app.tenant_id', t::text, true);

    UPDATE app.products p
    SET cost_price = COALESCE((
      SELECT sum(i.average_unit_cost * r.quantity / r.expected_yield)
      FROM app.recipes r
      JOIN app.ingredients i
        ON i.tenant_id = r.tenant_id AND i.id = r.ingredient_id
      WHERE r.tenant_id = p.tenant_id AND r.product_id = p.id
    ), 0)
    WHERE p.tenant_id = t AND p.cost_price = 0;
  END LOOP;
END $$;

COMMIT;
