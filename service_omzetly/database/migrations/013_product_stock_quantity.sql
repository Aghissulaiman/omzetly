-- Simple product stock for products that are not tracked through recipes
-- (the common case for LITE tenants). Recipe-based products keep using
-- ingredient balances / stock movements.

BEGIN;

SET search_path TO app, public;

ALTER TABLE products
  ADD COLUMN IF NOT EXISTS stock_quantity numeric(18,4) NOT NULL DEFAULT 0;

ALTER TABLE products DROP CONSTRAINT IF EXISTS products_stock_quantity_check;
ALTER TABLE products
  ADD CONSTRAINT products_stock_quantity_check CHECK (stock_quantity >= 0);

COMMIT;
