-- Omzetly PostgreSQL schema · initial migration
-- PostgreSQL 15+ · exact NUMERIC for money and quantity · tenant_id on every operational table.
-- All objects are created inside the `app` schema; search_path is pinned for this session.

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE SCHEMA IF NOT EXISTS app;
SET search_path TO app, public;

-- ─── Shared functions ─────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION app.set_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION app.current_tenant_id()
RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('app.tenant_id', true), '')::uuid
$$;

-- ─── Identity & tenancy ───────────────────────────────────────────────────────

CREATE TABLE tenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  legal_name text,
  business_type text,
  timezone text NOT NULL DEFAULT 'Asia/Jakarta',
  currency char(3) NOT NULL DEFAULT 'IDR',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  display_name text NOT NULL,
  password_hash text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','invited','disabled')),
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_lower_uq ON users (lower(email));

CREATE TABLE tenant_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  user_id uuid NOT NULL REFERENCES users(id),
  role text NOT NULL CHECK (role IN ('owner','admin','manager','cashier','inventory_staff','viewer')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','invited','revoked')),
  invited_by uuid REFERENCES users(id),
  joined_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, user_id),
  UNIQUE (tenant_id, id)
);

-- ─── Master data ──────────────────────────────────────────────────────────────

CREATE TABLE branches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  name text NOT NULL,
  code text NOT NULL,
  address text,
  phone text,
  timezone text NOT NULL DEFAULT 'Asia/Jakarta',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id), UNIQUE (tenant_id, code)
);

CREATE TABLE units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  name text NOT NULL,
  symbol text NOT NULL,
  dimension text NOT NULL CHECK (dimension IN ('mass','volume','count','length','other')),
  is_base boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id), UNIQUE (tenant_id, symbol)
);

CREATE TABLE unit_conversions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  from_unit_id uuid NOT NULL,
  to_unit_id uuid NOT NULL,
  factor numeric(20,8) NOT NULL CHECK (factor > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, from_unit_id) REFERENCES units(tenant_id,id),
  FOREIGN KEY (tenant_id, to_unit_id) REFERENCES units(tenant_id,id),
  CHECK (from_unit_id <> to_unit_id),
  UNIQUE (tenant_id, from_unit_id, to_unit_id)
);

CREATE TABLE product_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  name text NOT NULL,
  parent_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id), UNIQUE (tenant_id, name),
  FOREIGN KEY (tenant_id, parent_id) REFERENCES product_categories(tenant_id,id)
);

CREATE TABLE products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  category_id uuid,
  sku text,
  name text NOT NULL,
  description text,
  sale_price numeric(14,2) NOT NULL DEFAULT 0 CHECK (sale_price >= 0),
  is_active boolean NOT NULL DEFAULT true,
  track_inventory boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, category_id) REFERENCES product_categories(tenant_id,id)
);
CREATE UNIQUE INDEX products_tenant_sku_uq ON products(tenant_id, sku) WHERE sku IS NOT NULL;
CREATE INDEX products_tenant_name_idx ON products(tenant_id, name);

CREATE TABLE ingredients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  name text NOT NULL,
  sku text,
  base_unit_id uuid NOT NULL,
  reorder_point numeric(18,4) NOT NULL DEFAULT 0 CHECK (reorder_point >= 0),
  target_stock numeric(18,4) CHECK (target_stock IS NULL OR target_stock >= reorder_point),
  average_unit_cost numeric(14,4) NOT NULL DEFAULT 0 CHECK (average_unit_cost >= 0),
  shelf_life_days integer CHECK (shelf_life_days IS NULL OR shelf_life_days > 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, base_unit_id) REFERENCES units(tenant_id,id)
);
CREATE UNIQUE INDEX ingredients_tenant_sku_uq ON ingredients(tenant_id, sku) WHERE sku IS NOT NULL;
CREATE INDEX ingredients_tenant_name_idx ON ingredients(tenant_id, name);

-- Recipe quantity is expressed in the ingredient base unit per one product unit.
CREATE TABLE recipes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  product_id uuid NOT NULL,
  ingredient_id uuid NOT NULL,
  quantity numeric(18,6) NOT NULL CHECK (quantity > 0),
  expected_yield numeric(9,4) NOT NULL DEFAULT 1 CHECK (expected_yield > 0 AND expected_yield <= 1),
  valid_from date NOT NULL DEFAULT CURRENT_DATE,
  valid_until date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, product_id) REFERENCES products(tenant_id,id),
  FOREIGN KEY (tenant_id, ingredient_id) REFERENCES ingredients(tenant_id,id),
  CHECK (valid_until IS NULL OR valid_until >= valid_from),
  UNIQUE (tenant_id, product_id, ingredient_id, valid_from)
);
CREATE INDEX recipes_product_active_idx ON recipes(tenant_id, product_id, valid_from, valid_until);

CREATE TABLE inventory_locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  branch_id uuid NOT NULL,
  name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id), UNIQUE (tenant_id, id, branch_id),
  FOREIGN KEY (tenant_id, branch_id) REFERENCES branches(tenant_id,id),
  UNIQUE (tenant_id, branch_id, name)
);

CREATE TABLE suppliers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  name text NOT NULL,
  contact_name text,
  phone text,
  email text,
  address text,
  notes text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id)
);

-- ─── Purchasing ───────────────────────────────────────────────────────────────

CREATE TABLE purchase_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  branch_id uuid NOT NULL,
  supplier_id uuid,
  order_number text NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','ordered','partially_received','received','cancelled')),
  ordered_at timestamptz,
  expected_at timestamptz,
  notes text,
  created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id), UNIQUE (tenant_id, branch_id, order_number),
  FOREIGN KEY (tenant_id, branch_id) REFERENCES branches(tenant_id,id),
  FOREIGN KEY (tenant_id, supplier_id) REFERENCES suppliers(tenant_id,id)
);

CREATE TABLE purchase_order_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  purchase_order_id uuid NOT NULL,
  ingredient_id uuid NOT NULL,
  ordered_quantity numeric(18,4) NOT NULL CHECK (ordered_quantity > 0),
  unit_id uuid NOT NULL,
  unit_cost numeric(14,4) NOT NULL CHECK (unit_cost >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, purchase_order_id) REFERENCES purchase_orders(tenant_id,id),
  FOREIGN KEY (tenant_id, ingredient_id) REFERENCES ingredients(tenant_id,id),
  FOREIGN KEY (tenant_id, unit_id) REFERENCES units(tenant_id,id),
  UNIQUE (tenant_id, id)
);

CREATE TABLE ingredient_lots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  ingredient_id uuid NOT NULL,
  supplier_id uuid,
  lot_code text NOT NULL,
  received_at timestamptz,
  expires_at date,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id), UNIQUE (tenant_id, ingredient_id, lot_code),
  FOREIGN KEY (tenant_id, ingredient_id) REFERENCES ingredients(tenant_id,id),
  FOREIGN KEY (tenant_id, supplier_id) REFERENCES suppliers(tenant_id,id)
);

CREATE TABLE goods_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  purchase_order_id uuid,
  branch_id uuid NOT NULL,
  location_id uuid NOT NULL,
  receipt_number text NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'posted' CHECK (status IN ('draft','posted','voided')),
  notes text,
  received_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id), UNIQUE (tenant_id, branch_id, receipt_number),
  FOREIGN KEY (tenant_id, purchase_order_id) REFERENCES purchase_orders(tenant_id,id),
  FOREIGN KEY (tenant_id, branch_id) REFERENCES branches(tenant_id,id),
  FOREIGN KEY (tenant_id, location_id, branch_id) REFERENCES inventory_locations(tenant_id,id,branch_id)
);

CREATE TABLE goods_receipt_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  goods_receipt_id uuid NOT NULL,
  purchase_order_line_id uuid,
  ingredient_id uuid NOT NULL,
  ingredient_lot_id uuid,
  received_quantity numeric(18,4) NOT NULL CHECK (received_quantity > 0),
  unit_id uuid NOT NULL,
  unit_cost numeric(14,4) NOT NULL CHECK (unit_cost >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, goods_receipt_id) REFERENCES goods_receipts(tenant_id,id),
  FOREIGN KEY (tenant_id, purchase_order_line_id) REFERENCES purchase_order_lines(tenant_id,id),
  FOREIGN KEY (tenant_id, ingredient_id) REFERENCES ingredients(tenant_id,id),
  FOREIGN KEY (tenant_id, ingredient_lot_id) REFERENCES ingredient_lots(tenant_id,id),
  FOREIGN KEY (tenant_id, unit_id) REFERENCES units(tenant_id,id)
);

-- ─── Sales ────────────────────────────────────────────────────────────────────

CREATE TABLE sales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  branch_id uuid NOT NULL,
  receipt_number text NOT NULL,
  status text NOT NULL DEFAULT 'completed' CHECK (status IN ('draft','completed','voided','refunded')),
  channel text NOT NULL DEFAULT 'in_store' CHECK (channel IN ('in_store','online','manual','other')),
  sold_at timestamptz NOT NULL DEFAULT now(),
  subtotal numeric(14,2) NOT NULL CHECK (subtotal >= 0),
  discount_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  tax_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
  total_amount numeric(14,2) NOT NULL CHECK (total_amount >= 0),
  notes text,
  created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id), UNIQUE (tenant_id, branch_id, receipt_number),
  FOREIGN KEY (tenant_id, branch_id) REFERENCES branches(tenant_id,id),
  CHECK (discount_amount <= subtotal),
  CHECK (total_amount = subtotal - discount_amount + tax_amount)
);
CREATE INDEX sales_tenant_branch_sold_at_idx ON sales(tenant_id, branch_id, sold_at DESC) WHERE status = 'completed';

CREATE TABLE sale_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  sale_id uuid NOT NULL,
  product_id uuid NOT NULL,
  product_name_snapshot text NOT NULL,
  quantity numeric(18,4) NOT NULL CHECK (quantity > 0),
  unit_price numeric(14,2) NOT NULL CHECK (unit_price >= 0),
  discount_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  tax_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
  cost_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (cost_amount >= 0),
  line_total numeric(14,2) NOT NULL CHECK (line_total >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, sale_id) REFERENCES sales(tenant_id,id),
  FOREIGN KEY (tenant_id, product_id) REFERENCES products(tenant_id,id),
  UNIQUE (tenant_id, id),
  CHECK (discount_amount <= quantity * unit_price),
  CHECK (line_total = quantity * unit_price - discount_amount + tax_amount)
);
CREATE INDEX sale_lines_product_idx ON sale_lines(tenant_id, product_id);

CREATE TABLE payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  sale_id uuid NOT NULL,
  method text NOT NULL CHECK (method IN ('cash','bank_transfer','card','e_wallet','other')),
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  status text NOT NULL DEFAULT 'settled' CHECK (status IN ('pending','settled','failed','refunded')),
  reference text,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, sale_id) REFERENCES sales(tenant_id,id)
);
CREATE INDEX payments_sale_idx ON payments(tenant_id, sale_id);

-- ─── Expenses & waste ─────────────────────────────────────────────────────────

CREATE TABLE expense_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id), UNIQUE (tenant_id, name)
);

CREATE TABLE expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  branch_id uuid NOT NULL,
  category_id uuid,
  expense_number text NOT NULL,
  description text NOT NULL,
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  spent_at timestamptz NOT NULL DEFAULT now(),
  payment_method text CHECK (payment_method IN ('cash','bank_transfer','card','e_wallet','other')),
  status text NOT NULL DEFAULT 'posted' CHECK (status IN ('draft','posted','voided')),
  vendor_name text,
  notes text,
  created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id), UNIQUE (tenant_id, branch_id, expense_number),
  FOREIGN KEY (tenant_id, branch_id) REFERENCES branches(tenant_id,id),
  FOREIGN KEY (tenant_id, category_id) REFERENCES expense_categories(tenant_id,id)
);
CREATE INDEX expenses_tenant_branch_spent_at_idx ON expenses(tenant_id, branch_id, spent_at DESC) WHERE status = 'posted';

CREATE TABLE waste_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  branch_id uuid NOT NULL,
  location_id uuid,
  event_number text NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  reason text NOT NULL CHECK (reason IN ('expired','overproduction','spoilage','damage','quality_issue','other')),
  notes text,
  recorded_by uuid REFERENCES users(id),
  status text NOT NULL DEFAULT 'posted' CHECK (status IN ('draft','posted','voided')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id), UNIQUE (tenant_id, branch_id, event_number),
  FOREIGN KEY (tenant_id, branch_id) REFERENCES branches(tenant_id,id),
  FOREIGN KEY (tenant_id, location_id, branch_id) REFERENCES inventory_locations(tenant_id,id,branch_id)
);

CREATE TABLE waste_event_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  waste_event_id uuid NOT NULL,
  ingredient_id uuid NOT NULL,
  quantity numeric(18,4) NOT NULL CHECK (quantity > 0),
  unit_id uuid NOT NULL,
  estimated_unit_cost numeric(14,4) NOT NULL CHECK (estimated_unit_cost >= 0),
  estimated_loss numeric(14,2) GENERATED ALWAYS AS (round(quantity * estimated_unit_cost,2)) STORED,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, waste_event_id) REFERENCES waste_events(tenant_id,id),
  FOREIGN KEY (tenant_id, ingredient_id) REFERENCES ingredients(tenant_id,id),
  FOREIGN KEY (tenant_id, unit_id) REFERENCES units(tenant_id,id)
);
CREATE INDEX waste_events_branch_time_idx ON waste_events(tenant_id, branch_id, occurred_at DESC) WHERE status = 'posted';

-- ─── Inventory ledger & cache ─────────────────────────────────────────────────

-- Append-only movement ledger. API posts movements in the same transaction as source records.
CREATE TABLE stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  branch_id uuid NOT NULL,
  location_id uuid NOT NULL,
  ingredient_id uuid NOT NULL,
  movement_type text NOT NULL CHECK (movement_type IN ('opening','purchase_receipt','sale_consumption','waste','adjustment_in','adjustment_out','return_in','transfer_in','transfer_out')),
  quantity_delta numeric(18,4) NOT NULL CHECK (quantity_delta <> 0),
  unit_cost numeric(14,4) CHECK (unit_cost IS NULL OR unit_cost >= 0),
  occurred_at timestamptz NOT NULL DEFAULT now(),
  source_type text,
  source_id uuid,
  idempotency_key text,
  notes text,
  created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, branch_id) REFERENCES branches(tenant_id,id),
  FOREIGN KEY (tenant_id, location_id, branch_id) REFERENCES inventory_locations(tenant_id,id,branch_id),
  FOREIGN KEY (tenant_id, ingredient_id) REFERENCES ingredients(tenant_id,id),
  CHECK (
    (movement_type IN ('opening','purchase_receipt','adjustment_in','return_in','transfer_in') AND quantity_delta > 0)
    OR (movement_type IN ('sale_consumption','waste','adjustment_out','transfer_out') AND quantity_delta < 0)
  )
);
CREATE UNIQUE INDEX stock_movements_idempotency_uq ON stock_movements(tenant_id, idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX stock_movements_balance_idx ON stock_movements(tenant_id, location_id, ingredient_id, occurred_at);
CREATE INDEX stock_movements_source_idx ON stock_movements(tenant_id, source_type, source_id);

-- Transactionally maintained balance cache; the movement ledger remains the source of truth.
CREATE TABLE inventory_balances (
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  branch_id uuid NOT NULL,
  location_id uuid NOT NULL,
  ingredient_id uuid NOT NULL,
  quantity_on_hand numeric(18,4) NOT NULL DEFAULT 0 CHECK (quantity_on_hand >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, location_id, ingredient_id),
  FOREIGN KEY (tenant_id, branch_id) REFERENCES branches(tenant_id,id),
  FOREIGN KEY (tenant_id, location_id, branch_id) REFERENCES inventory_locations(tenant_id,id,branch_id),
  FOREIGN KEY (tenant_id, ingredient_id) REFERENCES ingredients(tenant_id,id)
);

CREATE OR REPLACE FUNCTION app.apply_stock_movement()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE new_quantity numeric(18,4);
BEGIN
  IF NEW.quantity_delta > 0 THEN
    INSERT INTO inventory_balances(tenant_id, branch_id, location_id, ingredient_id, quantity_on_hand)
    VALUES (NEW.tenant_id, NEW.branch_id, NEW.location_id, NEW.ingredient_id, NEW.quantity_delta)
    ON CONFLICT (tenant_id, location_id, ingredient_id)
    DO UPDATE SET quantity_on_hand = inventory_balances.quantity_on_hand + EXCLUDED.quantity_on_hand,
                  updated_at = now()
    RETURNING quantity_on_hand INTO new_quantity;
  ELSE
    UPDATE inventory_balances
    SET quantity_on_hand = quantity_on_hand + NEW.quantity_delta,
        updated_at = now()
    WHERE tenant_id = NEW.tenant_id
      AND location_id = NEW.location_id
      AND ingredient_id = NEW.ingredient_id
      AND quantity_on_hand + NEW.quantity_delta >= 0
    RETURNING quantity_on_hand INTO new_quantity;
  END IF;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Insufficient stock for ingredient % at location %', NEW.ingredient_id, NEW.location_id
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER stock_movement_apply_balance
AFTER INSERT ON stock_movements
FOR EACH ROW EXECUTE FUNCTION app.apply_stock_movement();

CREATE OR REPLACE FUNCTION app.reject_stock_movement_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Stock movements are immutable; add a reversal movement instead';
END;
$$;

CREATE TRIGGER stock_movement_immutable
BEFORE UPDATE OR DELETE ON stock_movements
FOR EACH ROW EXECUTE FUNCTION app.reject_stock_movement_mutation();

CREATE VIEW inventory_on_hand AS
SELECT tenant_id, branch_id, location_id, ingredient_id, quantity_on_hand
FROM inventory_balances;

-- ─── Forecasting & recommendations ────────────────────────────────────────────

CREATE TABLE forecast_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  branch_id uuid NOT NULL,
  model_name text NOT NULL,
  model_version text NOT NULL,
  method text NOT NULL CHECK (method IN ('moving_average','weighted_average','seasonal','manual','other')),
  training_from date,
  training_until date,
  generated_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'completed' CHECK (status IN ('queued','running','completed','failed')),
  parameters jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, branch_id) REFERENCES branches(tenant_id,id),
  CHECK (training_until IS NULL OR training_from IS NULL OR training_until >= training_from)
);

CREATE TABLE forecast_points (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  forecast_run_id uuid NOT NULL,
  product_id uuid,
  ingredient_id uuid,
  forecast_date date NOT NULL,
  predicted_quantity numeric(18,4) NOT NULL CHECK (predicted_quantity >= 0),
  lower_bound numeric(18,4),
  upper_bound numeric(18,4),
  confidence numeric(5,4) CHECK (confidence IS NULL OR confidence BETWEEN 0 AND 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, forecast_run_id) REFERENCES forecast_runs(tenant_id,id),
  FOREIGN KEY (tenant_id, product_id) REFERENCES products(tenant_id,id),
  FOREIGN KEY (tenant_id, ingredient_id) REFERENCES ingredients(tenant_id,id),
  CHECK ((product_id IS NOT NULL) <> (ingredient_id IS NOT NULL)),
  CHECK (lower_bound IS NULL OR lower_bound <= predicted_quantity),
  CHECK (upper_bound IS NULL OR upper_bound >= predicted_quantity)
);
CREATE INDEX forecast_points_date_idx ON forecast_points(tenant_id, forecast_date);
CREATE UNIQUE INDEX forecast_product_point_uq ON forecast_points(tenant_id, forecast_run_id, product_id, forecast_date) WHERE product_id IS NOT NULL;
CREATE UNIQUE INDEX forecast_ingredient_point_uq ON forecast_points(tenant_id, forecast_run_id, ingredient_id, forecast_date) WHERE ingredient_id IS NOT NULL;

CREATE TABLE recommendations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  branch_id uuid NOT NULL,
  forecast_run_id uuid,
  recommendation_type text NOT NULL CHECK (recommendation_type IN ('purchase_quantity','production_quantity','low_stock','waste_risk','sales_decline','profit_anomaly')),
  product_id uuid,
  ingredient_id uuid,
  as_of_date date NOT NULL DEFAULT CURRENT_DATE,
  target_date date,
  suggested_quantity numeric(18,4),
  suggested_unit_id uuid,
  estimated_savings numeric(14,2),
  confidence numeric(5,4) CHECK (confidence IS NULL OR confidence BETWEEN 0 AND 1),
  explanation text NOT NULL,
  evidence jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','accepted','dismissed','completed','expired')),
  user_feedback text,
  acted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, branch_id) REFERENCES branches(tenant_id,id),
  FOREIGN KEY (tenant_id, forecast_run_id) REFERENCES forecast_runs(tenant_id,id),
  FOREIGN KEY (tenant_id, product_id) REFERENCES products(tenant_id,id),
  FOREIGN KEY (tenant_id, ingredient_id) REFERENCES ingredients(tenant_id,id),
  FOREIGN KEY (tenant_id, suggested_unit_id) REFERENCES units(tenant_id,id),
  CHECK (target_date IS NULL OR target_date >= as_of_date),
  CHECK (suggested_quantity IS NULL OR suggested_quantity >= 0),
  CHECK ((product_id IS NOT NULL) OR (ingredient_id IS NOT NULL))
);
CREATE INDEX recommendations_inbox_idx ON recommendations(tenant_id, branch_id, status, created_at DESC);

-- ─── Traceability (later-stage module) ────────────────────────────────────────

CREATE TABLE supplier_certifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  supplier_id uuid NOT NULL,
  certification_name text NOT NULL,
  certificate_number text,
  issuer text,
  issued_at date,
  expires_at date,
  verification_status text NOT NULL DEFAULT 'unverified' CHECK (verification_status IN ('unverified','pending','verified','rejected','expired')),
  verified_at timestamptz,
  verification_notes text,
  document_uri text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, supplier_id) REFERENCES suppliers(tenant_id,id),
  CHECK (expires_at IS NULL OR issued_at IS NULL OR expires_at >= issued_at)
);

CREATE TABLE product_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  branch_id uuid NOT NULL,
  product_id uuid NOT NULL,
  batch_code text NOT NULL,
  produced_at timestamptz NOT NULL,
  expires_at date,
  quantity numeric(18,4) NOT NULL CHECK (quantity > 0),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','released','recalled','expired')),
  created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id), UNIQUE (tenant_id, branch_id, batch_code),
  FOREIGN KEY (tenant_id, branch_id) REFERENCES branches(tenant_id,id),
  FOREIGN KEY (tenant_id, product_id) REFERENCES products(tenant_id,id)
);

CREATE TABLE batch_ingredients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  batch_id uuid NOT NULL,
  ingredient_id uuid NOT NULL,
  ingredient_lot_id uuid,
  quantity_used numeric(18,4) NOT NULL CHECK (quantity_used > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, batch_id) REFERENCES product_batches(tenant_id,id),
  FOREIGN KEY (tenant_id, ingredient_id) REFERENCES ingredients(tenant_id,id),
  FOREIGN KEY (tenant_id, ingredient_lot_id) REFERENCES ingredient_lots(tenant_id,id),
  UNIQUE NULLS NOT DISTINCT (tenant_id, batch_id, ingredient_id, ingredient_lot_id)
);

CREATE TABLE product_qr_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  batch_id uuid NOT NULL,
  token_hash text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  FOREIGN KEY (tenant_id, batch_id) REFERENCES product_batches(tenant_id,id),
  UNIQUE (token_hash)
);

-- ─── Audit & idempotency ──────────────────────────────────────────────────────

CREATE TABLE audit_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  actor_user_id uuid REFERENCES users(id),
  action text NOT NULL,
  entity_table text NOT NULL,
  entity_id uuid,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  request_id text,
  ip_address inet,
  old_values jsonb,
  new_values jsonb,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX audit_log_tenant_time_idx ON audit_log(tenant_id, occurred_at DESC);

CREATE TABLE idempotency_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  key text NOT NULL,
  request_hash text NOT NULL,
  response_status integer,
  response_body jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  UNIQUE (tenant_id, key)
);

-- ─── Reporting views ──────────────────────────────────────────────────────────

CREATE VIEW daily_sales_summary AS
SELECT s.tenant_id, s.branch_id, (s.sold_at AT TIME ZONE 'Asia/Jakarta')::date AS business_date,
       count(DISTINCT s.id) AS transaction_count,
       coalesce(sum(s.subtotal),0)::numeric(16,2) AS gross_sales,
       coalesce(sum(s.discount_amount),0)::numeric(16,2) AS discounts,
       coalesce(sum(s.tax_amount),0)::numeric(16,2) AS taxes,
       coalesce(sum(s.total_amount),0)::numeric(16,2) AS net_sales
FROM sales s
WHERE s.status = 'completed'
GROUP BY s.tenant_id, s.branch_id, (s.sold_at AT TIME ZONE 'Asia/Jakarta')::date;

CREATE VIEW daily_expense_summary AS
SELECT tenant_id, branch_id, (spent_at AT TIME ZONE 'Asia/Jakarta')::date AS business_date,
       count(*) AS expense_count, sum(amount)::numeric(16,2) AS total_expenses
FROM expenses
WHERE status = 'posted'
GROUP BY tenant_id, branch_id, (spent_at AT TIME ZONE 'Asia/Jakarta')::date;

CREATE VIEW daily_waste_summary AS
SELECT e.tenant_id, e.branch_id, (e.occurred_at AT TIME ZONE 'Asia/Jakarta')::date AS business_date,
       count(DISTINCT e.id) AS event_count,
       coalesce(sum(l.estimated_loss),0)::numeric(16,2) AS estimated_waste_loss
FROM waste_events e
LEFT JOIN waste_event_lines l ON l.tenant_id=e.tenant_id AND l.waste_event_id=e.id
WHERE e.status = 'posted'
GROUP BY e.tenant_id, e.branch_id, (e.occurred_at AT TIME ZONE 'Asia/Jakarta')::date;

CREATE VIEW daily_product_margin_summary AS
SELECT s.tenant_id, s.branch_id, (s.sold_at AT TIME ZONE 'Asia/Jakarta')::date AS business_date,
       sl.product_id, sl.product_name_snapshot,
       sum(sl.quantity)::numeric(18,4) AS units_sold,
       sum(sl.line_total)::numeric(16,2) AS net_sales,
       sum(sl.cost_amount)::numeric(16,2) AS cost_of_goods_sold,
       sum(sl.line_total - sl.cost_amount)::numeric(16,2) AS gross_profit
FROM sales s
JOIN sale_lines sl ON sl.tenant_id=s.tenant_id AND sl.sale_id=s.id
WHERE s.status = 'completed'
GROUP BY s.tenant_id, s.branch_id, (s.sold_at AT TIME ZONE 'Asia/Jakarta')::date,
         sl.product_id, sl.product_name_snapshot;

-- ─── updated_at maintenance ───────────────────────────────────────────────────

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['tenants','users','tenant_memberships','branches','product_categories','products','ingredients','recipes','inventory_locations','suppliers','purchase_orders','sales','expenses','waste_events','forecast_runs','recommendations','supplier_certifications','product_batches'] LOOP
    EXECUTE format('CREATE TRIGGER %I_set_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION app.set_updated_at()', t, t);
  END LOOP;
END $$;

-- ─── Row-level security ───────────────────────────────────────────────────────
-- Backend sets app.tenant_id with SET LOCAL at the start of every transaction.

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'tenant_memberships','branches','units','unit_conversions','product_categories','products','ingredients','recipes',
    'inventory_locations','suppliers','purchase_orders','purchase_order_lines','goods_receipts','goods_receipt_lines','sales','sale_lines','payments',
    'expense_categories','expenses','waste_events','waste_event_lines','stock_movements','inventory_balances','ingredient_lots',
    'forecast_runs','forecast_points','recommendations','supplier_certifications','product_batches','batch_ingredients',
    'product_qr_tokens','audit_log','idempotency_keys'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_isolation ON %I USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id())', t);
  END LOOP;
END $$;

ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenants FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON tenants
  USING (id = app.current_tenant_id())
  WITH CHECK (id = app.current_tenant_id());

COMMIT;
