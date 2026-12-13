-- Extended demo data: fills every module that the frontend exposes but the
-- original seed leaves empty (sales, purchasing, expenses, waste, forecasts,
-- recommendations, traceability, members, audit).
--
-- The seed is idempotent and runs ONLY for the known demo tenant
-- (11111111-1111-4111-8111-111111111111). It must NOT run for real/new tenants,
-- otherwise demo business data (and a demo cashier member) leaks into them.
-- It reuses existing master data by natural key, and creates the minimum
-- master data (units, products, ingredients, location, supplier) when the demo
-- tenant does not have it yet.
--
-- Login tetap: owner@omzetly.demo / Password123!

BEGIN;

SET search_path TO app, public;

DO $$
DECLARE
  t record;
  v_user uuid;
  v_branch uuid;
  v_loc uuid;
  v_unit_g uuid;
  v_unit_kg uuid;
  v_unit_ml uuid;
  v_unit_l uuid;
  v_unit_pcs uuid;
  v_cat_drink uuid;
  v_cat_food uuid;
  v_prod_coffee uuid;
  v_prod_toast uuid;
  v_ing_coffee uuid;
  v_ing_milk uuid;
  v_ing_sugar uuid;
  v_ing_bread uuid;
  v_ing_cheese uuid;
  v_supplier uuid;
  v_exp_cat uuid;
  v_staff uuid;
  v_staff_email text;
  v_i int;
  v_qty_coffee int;
  v_qty_toast int;
  v_subtotal numeric(14,2);
  v_sale uuid;
  v_sold_at timestamptz;
  v_po uuid;
  v_po_line_coffee uuid;
  v_po_line_milk uuid;
  v_receipt uuid;
  v_lot_coffee uuid;
  v_lot_milk uuid;
  v_waste uuid;
  v_run uuid;
  v_batch uuid;
  v_qr_hash text;
BEGIN
  -- IMPORTANT: scope to demo tenant only to prevent demo data leaking into real tenants.
  FOR t IN
    SELECT id, name
    FROM app.tenants
    WHERE id = '11111111-1111-4111-8111-111111111111'::uuid
  LOOP
    PERFORM set_config('app.tenant_id', t.id::text, true);

    SELECT user_id INTO v_user
    FROM app.tenant_memberships
    WHERE tenant_id = t.id
    ORDER BY created_at
    LIMIT 1;

    -- ── Branch ──────────────────────────────────────────────────────────────
    SELECT id INTO v_branch
    FROM app.branches
    WHERE tenant_id = t.id
    ORDER BY created_at
    LIMIT 1;

    IF v_branch IS NULL THEN
      v_branch := md5(t.id::text || ':branch')::uuid;
      INSERT INTO app.branches (id, tenant_id, name, code, address, phone)
      VALUES (v_branch, t.id, 'Cabang Utama', 'MAIN', 'Jl. Demo No. 1, Jakarta', '021-555-0100')
      ON CONFLICT DO NOTHING;
      SELECT id INTO v_branch FROM app.branches WHERE tenant_id = t.id ORDER BY created_at LIMIT 1;
    END IF;

    -- ── Units ───────────────────────────────────────────────────────────────
    SELECT id INTO v_unit_g FROM app.units WHERE tenant_id = t.id AND symbol = 'g' LIMIT 1;
    IF v_unit_g IS NULL THEN
      v_unit_g := md5(t.id::text || ':unit:g')::uuid;
      INSERT INTO app.units (id, tenant_id, name, symbol, dimension, is_base)
      VALUES (v_unit_g, t.id, 'Gram', 'g', 'mass', true) ON CONFLICT DO NOTHING;
      SELECT id INTO v_unit_g FROM app.units WHERE tenant_id = t.id AND symbol = 'g' LIMIT 1;
    END IF;

    SELECT id INTO v_unit_kg FROM app.units WHERE tenant_id = t.id AND symbol = 'kg' LIMIT 1;
    IF v_unit_kg IS NULL THEN
      v_unit_kg := md5(t.id::text || ':unit:kg')::uuid;
      INSERT INTO app.units (id, tenant_id, name, symbol, dimension, is_base)
      VALUES (v_unit_kg, t.id, 'Kilogram', 'kg', 'mass', false) ON CONFLICT DO NOTHING;
      SELECT id INTO v_unit_kg FROM app.units WHERE tenant_id = t.id AND symbol = 'kg' LIMIT 1;
    END IF;

    SELECT id INTO v_unit_ml FROM app.units WHERE tenant_id = t.id AND symbol = 'ml' LIMIT 1;
    IF v_unit_ml IS NULL THEN
      v_unit_ml := md5(t.id::text || ':unit:ml')::uuid;
      INSERT INTO app.units (id, tenant_id, name, symbol, dimension, is_base)
      VALUES (v_unit_ml, t.id, 'Milliliter', 'ml', 'volume', true) ON CONFLICT DO NOTHING;
      SELECT id INTO v_unit_ml FROM app.units WHERE tenant_id = t.id AND symbol = 'ml' LIMIT 1;
    END IF;

    SELECT id INTO v_unit_l FROM app.units WHERE tenant_id = t.id AND symbol = 'l' LIMIT 1;
    IF v_unit_l IS NULL THEN
      v_unit_l := md5(t.id::text || ':unit:l')::uuid;
      INSERT INTO app.units (id, tenant_id, name, symbol, dimension, is_base)
      VALUES (v_unit_l, t.id, 'Liter', 'l', 'volume', false) ON CONFLICT DO NOTHING;
      SELECT id INTO v_unit_l FROM app.units WHERE tenant_id = t.id AND symbol = 'l' LIMIT 1;
    END IF;

    SELECT id INTO v_unit_pcs FROM app.units WHERE tenant_id = t.id AND symbol = 'pcs' LIMIT 1;
    IF v_unit_pcs IS NULL THEN
      v_unit_pcs := md5(t.id::text || ':unit:pcs')::uuid;
      INSERT INTO app.units (id, tenant_id, name, symbol, dimension, is_base)
      VALUES (v_unit_pcs, t.id, 'Pieces', 'pcs', 'count', true) ON CONFLICT DO NOTHING;
      SELECT id INTO v_unit_pcs FROM app.units WHERE tenant_id = t.id AND symbol = 'pcs' LIMIT 1;
    END IF;

    INSERT INTO app.unit_conversions (id, tenant_id, from_unit_id, to_unit_id, factor)
    VALUES (md5(t.id::text || ':conv:g-kg')::uuid, t.id, v_unit_g, v_unit_kg, 0.001)
    ON CONFLICT DO NOTHING;

    INSERT INTO app.unit_conversions (id, tenant_id, from_unit_id, to_unit_id, factor)
    VALUES (md5(t.id::text || ':conv:ml-l')::uuid, t.id, v_unit_ml, v_unit_l, 0.001)
    ON CONFLICT DO NOTHING;

    -- ── Categories, products, ingredients, recipes ──────────────────────────
    SELECT id INTO v_cat_drink FROM app.product_categories WHERE tenant_id = t.id AND name = 'Minuman' LIMIT 1;
    IF v_cat_drink IS NULL THEN
      v_cat_drink := md5(t.id::text || ':category:drink')::uuid;
      INSERT INTO app.product_categories (id, tenant_id, name)
      VALUES (v_cat_drink, t.id, 'Minuman') ON CONFLICT DO NOTHING;
      SELECT id INTO v_cat_drink FROM app.product_categories WHERE tenant_id = t.id AND name = 'Minuman' LIMIT 1;
    END IF;

    SELECT id INTO v_cat_food FROM app.product_categories WHERE tenant_id = t.id AND name = 'Makanan' LIMIT 1;
    IF v_cat_food IS NULL THEN
      v_cat_food := md5(t.id::text || ':category:food')::uuid;
      INSERT INTO app.product_categories (id, tenant_id, name)
      VALUES (v_cat_food, t.id, 'Makanan') ON CONFLICT DO NOTHING;
      SELECT id INTO v_cat_food FROM app.product_categories WHERE tenant_id = t.id AND name = 'Makanan' LIMIT 1;
    END IF;

    v_prod_coffee := md5(t.id::text || ':product:coffee')::uuid;
    INSERT INTO app.products (id, tenant_id, category_id, sku, name, description, cost_price, sale_price)
    VALUES (v_prod_coffee, t.id, v_cat_drink, 'DRK-001', 'Kopi Susu', 'Kopi susu gula aren', 12.15, 18000)
    ON CONFLICT DO NOTHING;
    SELECT id INTO v_prod_coffee FROM app.products WHERE tenant_id = t.id AND sku = 'DRK-001' LIMIT 1;

    v_prod_toast := md5(t.id::text || ':product:toast')::uuid;
    INSERT INTO app.products (id, tenant_id, category_id, sku, name, description, cost_price, sale_price)
    VALUES (v_prod_toast, t.id, v_cat_food, 'FOD-001', 'Roti Bakar', 'Roti bakar cokelat keju', 7.00, 22000)
    ON CONFLICT DO NOTHING;
    SELECT id INTO v_prod_toast FROM app.products WHERE tenant_id = t.id AND sku = 'FOD-001' LIMIT 1;

    v_ing_coffee := md5(t.id::text || ':ingredient:coffee')::uuid;
    INSERT INTO app.ingredients (id, tenant_id, name, sku, base_unit_id, reorder_point, target_stock, average_unit_cost)
    VALUES (v_ing_coffee, t.id, 'Kopi Bubuk', 'ING-001', v_unit_g, 500, 3000, 0.45)
    ON CONFLICT DO NOTHING;
    SELECT id INTO v_ing_coffee FROM app.ingredients WHERE tenant_id = t.id AND sku = 'ING-001' LIMIT 1;

    v_ing_milk := md5(t.id::text || ':ingredient:milk')::uuid;
    INSERT INTO app.ingredients (id, tenant_id, name, sku, base_unit_id, reorder_point, target_stock, average_unit_cost)
    VALUES (v_ing_milk, t.id, 'Susu Cair', 'ING-002', v_unit_ml, 2000, 12000, 0.02)
    ON CONFLICT DO NOTHING;
    SELECT id INTO v_ing_milk FROM app.ingredients WHERE tenant_id = t.id AND sku = 'ING-002' LIMIT 1;

    v_ing_sugar := md5(t.id::text || ':ingredient:sugar')::uuid;
    INSERT INTO app.ingredients (id, tenant_id, name, sku, base_unit_id, reorder_point, target_stock, average_unit_cost)
    VALUES (v_ing_sugar, t.id, 'Gula Pasir', 'ING-003', v_unit_g, 1000, 6000, 0.01)
    ON CONFLICT DO NOTHING;
    SELECT id INTO v_ing_sugar FROM app.ingredients WHERE tenant_id = t.id AND sku = 'ING-003' LIMIT 1;

    v_ing_bread := md5(t.id::text || ':ingredient:bread')::uuid;
    INSERT INTO app.ingredients (id, tenant_id, name, sku, base_unit_id, reorder_point, target_stock, average_unit_cost)
    VALUES (v_ing_bread, t.id, 'Roti Tawar', 'ING-004', v_unit_pcs, 20, 150, 3.50)
    ON CONFLICT DO NOTHING;
    SELECT id INTO v_ing_bread FROM app.ingredients WHERE tenant_id = t.id AND sku = 'ING-004' LIMIT 1;

    -- Sengaja dibuat di bawah reorder point supaya laporan "Stok menipis" berisi.
    v_ing_cheese := md5(t.id::text || ':ingredient:cheese')::uuid;
    INSERT INTO app.ingredients (id, tenant_id, name, sku, base_unit_id, reorder_point, target_stock, average_unit_cost)
    VALUES (v_ing_cheese, t.id, 'Keju Cheddar', 'ING-005', v_unit_g, 1000, 5000, 0.15)
    ON CONFLICT DO NOTHING;
    SELECT id INTO v_ing_cheese FROM app.ingredients WHERE tenant_id = t.id AND sku = 'ING-005' LIMIT 1;

    IF NOT EXISTS (
      SELECT 1 FROM app.recipes
      WHERE tenant_id = t.id AND product_id = v_prod_coffee
        AND ingredient_id = v_ing_coffee AND valid_until IS NULL
    ) THEN
      INSERT INTO app.recipes (id, tenant_id, product_id, ingredient_id, quantity, expected_yield)
      VALUES (md5(t.id::text || ':recipe:coffee:coffee')::uuid, t.id, v_prod_coffee, v_ing_coffee, 20, 1)
      ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM app.recipes
      WHERE tenant_id = t.id AND product_id = v_prod_coffee
        AND ingredient_id = v_ing_milk AND valid_until IS NULL
    ) THEN
      INSERT INTO app.recipes (id, tenant_id, product_id, ingredient_id, quantity, expected_yield)
      VALUES (md5(t.id::text || ':recipe:coffee:milk')::uuid, t.id, v_prod_coffee, v_ing_milk, 150, 1)
      ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM app.recipes
      WHERE tenant_id = t.id AND product_id = v_prod_coffee
        AND ingredient_id = v_ing_sugar AND valid_until IS NULL
    ) THEN
      INSERT INTO app.recipes (id, tenant_id, product_id, ingredient_id, quantity, expected_yield)
      VALUES (md5(t.id::text || ':recipe:coffee:sugar')::uuid, t.id, v_prod_coffee, v_ing_sugar, 15, 1)
      ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM app.recipes
      WHERE tenant_id = t.id AND product_id = v_prod_toast
        AND ingredient_id = v_ing_bread AND valid_until IS NULL
    ) THEN
      INSERT INTO app.recipes (id, tenant_id, product_id, ingredient_id, quantity, expected_yield)
      VALUES (md5(t.id::text || ':recipe:toast:bread')::uuid, t.id, v_prod_toast, v_ing_bread, 2, 1)
      ON CONFLICT DO NOTHING;
    END IF;

    -- ── Location, supplier, expense category ────────────────────────────────
    SELECT id INTO v_loc FROM app.inventory_locations WHERE tenant_id = t.id AND name = 'Gudang Utama' LIMIT 1;
    IF v_loc IS NULL THEN
      v_loc := md5(t.id::text || ':location:main')::uuid;
      INSERT INTO app.inventory_locations (id, tenant_id, branch_id, name)
      VALUES (v_loc, t.id, v_branch, 'Gudang Utama') ON CONFLICT DO NOTHING;
      SELECT id INTO v_loc FROM app.inventory_locations WHERE tenant_id = t.id AND name = 'Gudang Utama' LIMIT 1;
    END IF;

    SELECT id INTO v_supplier FROM app.suppliers WHERE tenant_id = t.id AND name = 'Sumber Rasa' LIMIT 1;
    IF v_supplier IS NULL THEN
      v_supplier := md5(t.id::text || ':supplier:main')::uuid;
      INSERT INTO app.suppliers (id, tenant_id, name, contact_name, phone, email)
      VALUES (v_supplier, t.id, 'Sumber Rasa', 'Pak Dimas', '0812-3456-7890', 'halo@sumberrasa.demo')
      ON CONFLICT DO NOTHING;
      SELECT id INTO v_supplier FROM app.suppliers WHERE tenant_id = t.id AND name = 'Sumber Rasa' LIMIT 1;
    END IF;

    SELECT id INTO v_exp_cat FROM app.expense_categories WHERE tenant_id = t.id ORDER BY created_at LIMIT 1;
    IF v_exp_cat IS NULL THEN
      v_exp_cat := md5(t.id::text || ':expense-category:ops')::uuid;
      INSERT INTO app.expense_categories (id, tenant_id, name)
      VALUES (v_exp_cat, t.id, 'Operasional') ON CONFLICT DO NOTHING;
      SELECT id INTO v_exp_cat FROM app.expense_categories WHERE tenant_id = t.id ORDER BY created_at LIMIT 1;
    END IF;

    -- ── Opening stock (idempotent; adds a safe buffer for demo sales) ────────
    INSERT INTO app.stock_movements
      (id, tenant_id, branch_id, location_id, ingredient_id, movement_type, quantity_delta,
       unit_cost, occurred_at, source_type, idempotency_key, created_by)
    VALUES
      (md5(t.id::text || ':opening:coffee')::uuid, t.id, v_branch, v_loc, v_ing_coffee,
       'opening', 5000, 0.45, now() - interval '30 days', 'seed', 'seed:opening:coffee', v_user)
    ON CONFLICT DO NOTHING;

    INSERT INTO app.stock_movements
      (id, tenant_id, branch_id, location_id, ingredient_id, movement_type, quantity_delta,
       unit_cost, occurred_at, source_type, idempotency_key, created_by)
    VALUES
      (md5(t.id::text || ':opening:milk')::uuid, t.id, v_branch, v_loc, v_ing_milk,
       'opening', 20000, 0.02, now() - interval '30 days', 'seed', 'seed:opening:milk', v_user)
    ON CONFLICT DO NOTHING;

    INSERT INTO app.stock_movements
      (id, tenant_id, branch_id, location_id, ingredient_id, movement_type, quantity_delta,
       unit_cost, occurred_at, source_type, idempotency_key, created_by)
    VALUES
      (md5(t.id::text || ':opening:sugar')::uuid, t.id, v_branch, v_loc, v_ing_sugar,
       'opening', 10000, 0.01, now() - interval '30 days', 'seed', 'seed:opening:sugar', v_user)
    ON CONFLICT DO NOTHING;

    INSERT INTO app.stock_movements
      (id, tenant_id, branch_id, location_id, ingredient_id, movement_type, quantity_delta,
       unit_cost, occurred_at, source_type, idempotency_key, created_by)
    VALUES
      (md5(t.id::text || ':opening:bread')::uuid, t.id, v_branch, v_loc, v_ing_bread,
       'opening', 300, 3.50, now() - interval '30 days', 'seed', 'seed:opening:bread', v_user)
    ON CONFLICT DO NOTHING;

    INSERT INTO app.stock_movements
      (id, tenant_id, branch_id, location_id, ingredient_id, movement_type, quantity_delta,
       unit_cost, occurred_at, source_type, idempotency_key, created_by)
    VALUES
      (md5(t.id::text || ':opening:cheese')::uuid, t.id, v_branch, v_loc, v_ing_cheese,
       'opening', 50, 0.15, now() - interval '30 days', 'seed', 'seed:opening:cheese', v_user)
    ON CONFLICT DO NOTHING;

    -- ── Sales, sale lines, payments, stock consumption ─────────────────────
    FOR v_i IN 1..6 LOOP
      v_sale := md5(t.id::text || ':sale:' || v_i)::uuid;
      v_sold_at := now() - (6 - v_i) * interval '1 day';
      v_qty_coffee := 2 + (v_i % 2);
      v_qty_toast := v_i % 3;
      v_subtotal := v_qty_coffee * 18000 + v_qty_toast * 22000;

      INSERT INTO app.sales
        (id, tenant_id, branch_id, receipt_number, status, channel, sold_at,
         subtotal, discount_amount, tax_amount, total_amount, notes, created_by)
      VALUES
        (v_sale, t.id, v_branch, 'DEMO-SALE-' || lpad(v_i::text, 3, '0'), 'completed', 'in_store',
         v_sold_at, v_subtotal, 0, 0, v_subtotal, 'Transaksi demo Omzetly', v_user)
      ON CONFLICT DO NOTHING;

      INSERT INTO app.sale_lines
        (id, tenant_id, sale_id, product_id, product_name_snapshot, quantity, unit_price,
         discount_amount, tax_amount, cost_amount, line_total)
      VALUES
        (md5(t.id::text || ':sale:' || v_i || ':line:coffee')::uuid, t.id, v_sale, v_prod_coffee,
         'Kopi Susu', v_qty_coffee, 18000, 0, 0, v_qty_coffee * 7000,
         v_qty_coffee * 18000)
      ON CONFLICT DO NOTHING;

      IF v_qty_toast > 0 THEN
        INSERT INTO app.sale_lines
          (id, tenant_id, sale_id, product_id, product_name_snapshot, quantity, unit_price,
           discount_amount, tax_amount, cost_amount, line_total)
        VALUES
          (md5(t.id::text || ':sale:' || v_i || ':line:toast')::uuid, t.id, v_sale, v_prod_toast,
           'Roti Bakar', v_qty_toast, 22000, 0, 0, v_qty_toast * 9000,
           v_qty_toast * 22000)
        ON CONFLICT DO NOTHING;
      END IF;

      INSERT INTO app.payments
        (id, tenant_id, sale_id, method, amount, status, reference, paid_at)
      VALUES
        (md5(t.id::text || ':sale:' || v_i || ':payment')::uuid, t.id, v_sale, 'cash',
         v_subtotal, 'settled', 'DEMO-PAY-' || lpad(v_i::text, 3, '0'), v_sold_at)
      ON CONFLICT DO NOTHING;

      INSERT INTO app.stock_movements
        (id, tenant_id, branch_id, location_id, ingredient_id, movement_type, quantity_delta,
         unit_cost, occurred_at, source_type, source_id, idempotency_key, created_by)
      VALUES
        (md5(t.id::text || ':sale:' || v_i || ':move:coffee')::uuid, t.id, v_branch, v_loc,
         v_ing_coffee, 'sale_consumption', -(v_qty_coffee * 20), 0.45, v_sold_at, 'sale',
         v_sale, 'seed:sale:' || v_i || ':coffee', v_user)
      ON CONFLICT DO NOTHING;

      INSERT INTO app.stock_movements
        (id, tenant_id, branch_id, location_id, ingredient_id, movement_type, quantity_delta,
         unit_cost, occurred_at, source_type, source_id, idempotency_key, created_by)
      VALUES
        (md5(t.id::text || ':sale:' || v_i || ':move:milk')::uuid, t.id, v_branch, v_loc,
         v_ing_milk, 'sale_consumption', -(v_qty_coffee * 150), 0.02, v_sold_at, 'sale',
         v_sale, 'seed:sale:' || v_i || ':milk', v_user)
      ON CONFLICT DO NOTHING;

      INSERT INTO app.stock_movements
        (id, tenant_id, branch_id, location_id, ingredient_id, movement_type, quantity_delta,
         unit_cost, occurred_at, source_type, source_id, idempotency_key, created_by)
      VALUES
        (md5(t.id::text || ':sale:' || v_i || ':move:sugar')::uuid, t.id, v_branch, v_loc,
         v_ing_sugar, 'sale_consumption', -(v_qty_coffee * 15), 0.01, v_sold_at, 'sale',
         v_sale, 'seed:sale:' || v_i || ':sugar', v_user)
      ON CONFLICT DO NOTHING;

      IF v_qty_toast > 0 THEN
        INSERT INTO app.stock_movements
          (id, tenant_id, branch_id, location_id, ingredient_id, movement_type, quantity_delta,
           unit_cost, occurred_at, source_type, source_id, idempotency_key, created_by)
        VALUES
          (md5(t.id::text || ':sale:' || v_i || ':move:bread')::uuid, t.id, v_branch, v_loc,
           v_ing_bread, 'sale_consumption', -(v_qty_toast * 2), 3.50, v_sold_at, 'sale',
           v_sale, 'seed:sale:' || v_i || ':bread', v_user)
        ON CONFLICT DO NOTHING;
      END IF;
    END LOOP;

    -- ── Purchase order + goods receipt + lots ──────────────────────────────
    v_po := md5(t.id::text || ':po:1')::uuid;
    INSERT INTO app.purchase_orders
      (id, tenant_id, branch_id, supplier_id, order_number, status, ordered_at, expected_at, notes, created_by)
    VALUES
      (v_po, t.id, v_branch, v_supplier, 'DEMO-PO-001', 'received',
       now() - interval '10 days', now() - interval '5 days', 'Restock bahan baku demo', v_user)
    ON CONFLICT DO NOTHING;
    SELECT id INTO v_po FROM app.purchase_orders
    WHERE tenant_id = t.id AND branch_id = v_branch AND order_number = 'DEMO-PO-001' LIMIT 1;

    v_po_line_coffee := md5(t.id::text || ':po:1:line:coffee')::uuid;
    INSERT INTO app.purchase_order_lines
      (id, tenant_id, purchase_order_id, ingredient_id, ordered_quantity, unit_id, unit_cost)
    VALUES
      (v_po_line_coffee, t.id, v_po, v_ing_coffee, 5000, v_unit_g, 0.45)
    ON CONFLICT DO NOTHING;
    SELECT id INTO v_po_line_coffee FROM app.purchase_order_lines
    WHERE tenant_id = t.id AND purchase_order_id = v_po AND ingredient_id = v_ing_coffee LIMIT 1;

    v_po_line_milk := md5(t.id::text || ':po:1:line:milk')::uuid;
    INSERT INTO app.purchase_order_lines
      (id, tenant_id, purchase_order_id, ingredient_id, ordered_quantity, unit_id, unit_cost)
    VALUES
      (v_po_line_milk, t.id, v_po, v_ing_milk, 10000, v_unit_ml, 0.02)
    ON CONFLICT DO NOTHING;
    SELECT id INTO v_po_line_milk FROM app.purchase_order_lines
    WHERE tenant_id = t.id AND purchase_order_id = v_po AND ingredient_id = v_ing_milk LIMIT 1;

    v_receipt := md5(t.id::text || ':receipt:1')::uuid;
    INSERT INTO app.goods_receipts
      (id, tenant_id, purchase_order_id, branch_id, location_id, receipt_number,
       received_at, status, notes, received_by)
    VALUES
      (v_receipt, t.id, v_po, v_branch, v_loc, 'DEMO-GR-001',
       now() - interval '5 days', 'posted', 'Penerimaan bahan baku demo', v_user)
    ON CONFLICT DO NOTHING;
    SELECT id INTO v_receipt FROM app.goods_receipts
    WHERE tenant_id = t.id AND branch_id = v_branch AND receipt_number = 'DEMO-GR-001' LIMIT 1;

    v_lot_coffee := md5(t.id::text || ':lot:coffee:1')::uuid;
    INSERT INTO app.ingredient_lots
      (id, tenant_id, ingredient_id, supplier_id, lot_code, received_at, expires_at, notes)
    VALUES
      (v_lot_coffee, t.id, v_ing_coffee, v_supplier, 'LOT-COFFEE-001',
       now() - interval '5 days', (current_date + 30), 'Lot demo kopi')
    ON CONFLICT DO NOTHING;
    SELECT id INTO v_lot_coffee FROM app.ingredient_lots
    WHERE tenant_id = t.id AND ingredient_id = v_ing_coffee AND lot_code = 'LOT-COFFEE-001' LIMIT 1;

    v_lot_milk := md5(t.id::text || ':lot:milk:1')::uuid;
    INSERT INTO app.ingredient_lots
      (id, tenant_id, ingredient_id, supplier_id, lot_code, received_at, expires_at, notes)
    VALUES
      (v_lot_milk, t.id, v_ing_milk, v_supplier, 'LOT-MILK-001',
       now() - interval '5 days', (current_date + 14), 'Lot demo susu')
    ON CONFLICT DO NOTHING;
    SELECT id INTO v_lot_milk FROM app.ingredient_lots
    WHERE tenant_id = t.id AND ingredient_id = v_ing_milk AND lot_code = 'LOT-MILK-001' LIMIT 1;

    INSERT INTO app.goods_receipt_lines
      (id, tenant_id, goods_receipt_id, purchase_order_line_id, ingredient_id,
       ingredient_lot_id, received_quantity, unit_id, unit_cost)
    VALUES
      (md5(t.id::text || ':receipt:1:line:coffee')::uuid, t.id, v_receipt, v_po_line_coffee,
       v_ing_coffee, v_lot_coffee, 5000, v_unit_g, 0.45)
    ON CONFLICT DO NOTHING;

    INSERT INTO app.goods_receipt_lines
      (id, tenant_id, goods_receipt_id, purchase_order_line_id, ingredient_id,
       ingredient_lot_id, received_quantity, unit_id, unit_cost)
    VALUES
      (md5(t.id::text || ':receipt:1:line:milk')::uuid, t.id, v_receipt, v_po_line_milk,
       v_ing_milk, v_lot_milk, 10000, v_unit_ml, 0.02)
    ON CONFLICT DO NOTHING;

    INSERT INTO app.stock_movements
      (id, tenant_id, branch_id, location_id, ingredient_id, movement_type, quantity_delta,
       unit_cost, occurred_at, source_type, source_id, idempotency_key, created_by)
    VALUES
      (md5(t.id::text || ':receipt:1:move:coffee')::uuid, t.id, v_branch, v_loc, v_ing_coffee,
       'purchase_receipt', 5000, 0.45, now() - interval '5 days', 'goods_receipt',
       v_receipt, 'seed:receipt:1:coffee', v_user)
    ON CONFLICT DO NOTHING;

    INSERT INTO app.stock_movements
      (id, tenant_id, branch_id, location_id, ingredient_id, movement_type, quantity_delta,
       unit_cost, occurred_at, source_type, source_id, idempotency_key, created_by)
    VALUES
      (md5(t.id::text || ':receipt:1:move:milk')::uuid, t.id, v_branch, v_loc, v_ing_milk,
       'purchase_receipt', 10000, 0.02, now() - interval '5 days', 'goods_receipt',
       v_receipt, 'seed:receipt:1:milk', v_user)
    ON CONFLICT DO NOTHING;

    -- ── Expenses ───────────────────────────────────────────────────────────
    FOR v_i IN 1..5 LOOP
      INSERT INTO app.expenses
        (id, tenant_id, branch_id, category_id, expense_number, description, amount,
         spent_at, payment_method, status, vendor_name, created_by)
      VALUES
        (md5(t.id::text || ':expense:' || v_i)::uuid, t.id, v_branch, v_exp_cat,
         'DEMO-EXP-' || lpad(v_i::text, 3, '0'),
         'Biaya operasional demo ' || v_i,
         150000 + (v_i * 50000),
         now() - (6 - v_i) * interval '1 day',
         'cash', 'posted', 'Vendor Demo', v_user)
      ON CONFLICT DO NOTHING;
    END LOOP;

    -- ── Waste ──────────────────────────────────────────────────────────────
    v_waste := md5(t.id::text || ':waste:1')::uuid;
    INSERT INTO app.waste_events
      (id, tenant_id, branch_id, location_id, event_number, occurred_at, reason, notes,
       recorded_by, status)
    VALUES
      (v_waste, t.id, v_branch, v_loc, 'DEMO-WASTE-001', now() - interval '2 days',
       'expired', 'Bahan baku kedaluwarsa saat pengecekan harian', v_user, 'posted')
    ON CONFLICT DO NOTHING;
    SELECT id INTO v_waste FROM app.waste_events
    WHERE tenant_id = t.id AND branch_id = v_branch AND event_number = 'DEMO-WASTE-001' LIMIT 1;

    INSERT INTO app.waste_event_lines
      (id, tenant_id, waste_event_id, ingredient_id, quantity, unit_id, estimated_unit_cost)
    VALUES
      (md5(t.id::text || ':waste:1:line:coffee')::uuid, t.id, v_waste, v_ing_coffee,
       100, v_unit_g, 0.45)
    ON CONFLICT DO NOTHING;

    INSERT INTO app.waste_event_lines
      (id, tenant_id, waste_event_id, ingredient_id, quantity, unit_id, estimated_unit_cost)
    VALUES
      (md5(t.id::text || ':waste:1:line:milk')::uuid, t.id, v_waste, v_ing_milk,
       500, v_unit_ml, 0.02)
    ON CONFLICT DO NOTHING;

    INSERT INTO app.stock_movements
      (id, tenant_id, branch_id, location_id, ingredient_id, movement_type, quantity_delta,
       unit_cost, occurred_at, source_type, source_id, idempotency_key, created_by)
    VALUES
      (md5(t.id::text || ':waste:1:move:coffee')::uuid, t.id, v_branch, v_loc, v_ing_coffee,
       'waste', -100, 0.45, now() - interval '2 days', 'waste_event', v_waste,
       'seed:waste:1:coffee', v_user)
    ON CONFLICT DO NOTHING;

    INSERT INTO app.stock_movements
      (id, tenant_id, branch_id, location_id, ingredient_id, movement_type, quantity_delta,
       unit_cost, occurred_at, source_type, source_id, idempotency_key, created_by)
    VALUES
      (md5(t.id::text || ':waste:1:move:milk')::uuid, t.id, v_branch, v_loc, v_ing_milk,
       'waste', -500, 0.02, now() - interval '2 days', 'waste_event', v_waste,
       'seed:waste:1:milk', v_user)
    ON CONFLICT DO NOTHING;

    -- ── Forecast ───────────────────────────────────────────────────────────
    SELECT id INTO v_run FROM app.forecast_runs
    WHERE tenant_id = t.id ORDER BY generated_at DESC LIMIT 1;

    IF v_run IS NULL THEN
      v_run := md5(t.id::text || ':forecast:1')::uuid;
      INSERT INTO app.forecast_runs
        (id, tenant_id, branch_id, model_name, model_version, method,
         training_from, training_until, generated_at, status, parameters, created_by)
      VALUES
        (v_run, t.id, v_branch, 'omzetly-demo', 'v1', 'seasonal',
         current_date - 30, current_date, now(), 'completed', '{"windowDays": 30}'::jsonb, v_user)
      ON CONFLICT DO NOTHING;
      SELECT id INTO v_run FROM app.forecast_runs
      WHERE tenant_id = t.id ORDER BY generated_at DESC LIMIT 1;
    END IF;

    FOR v_i IN 1..7 LOOP
      INSERT INTO app.forecast_points
        (id, tenant_id, forecast_run_id, product_id, forecast_date, predicted_quantity,
         lower_bound, upper_bound, confidence)
      VALUES
        (md5(t.id::text || ':forecast:1:point:product:' || v_i)::uuid, t.id, v_run,
         v_prod_coffee, current_date + v_i, 42 + (v_i * 3), 35 + (v_i * 3),
         52 + (v_i * 3), 0.82)
      ON CONFLICT DO NOTHING;

      INSERT INTO app.forecast_points
        (id, tenant_id, forecast_run_id, ingredient_id, forecast_date, predicted_quantity,
         lower_bound, upper_bound, confidence)
      VALUES
        (md5(t.id::text || ':forecast:1:point:ingredient:' || v_i)::uuid, t.id, v_run,
         v_ing_coffee, current_date + v_i, 840 + (v_i * 60), 700 + (v_i * 60),
         1000 + (v_i * 60), 0.78)
      ON CONFLICT DO NOTHING;
    END LOOP;

    -- ── Recommendations ────────────────────────────────────────────────────
    INSERT INTO app.recommendations
      (id, tenant_id, branch_id, forecast_run_id, recommendation_type, ingredient_id,
       as_of_date, target_date, suggested_quantity, suggested_unit_id, estimated_savings,
       confidence, explanation, evidence, status)
    VALUES
      (md5(t.id::text || ':recommendation:1')::uuid, t.id, v_branch, v_run, 'low_stock',
       v_ing_coffee, current_date, current_date + 7, 5000, v_unit_g, 250000, 0.9,
       'Stok kopi mendekati reorder point. Disarankan restock sebelum akhir minggu.',
       '{"source": "demo-seed", "driver": "reorder-point"}'::jsonb, 'new')
    ON CONFLICT DO NOTHING;

    INSERT INTO app.recommendations
      (id, tenant_id, branch_id, forecast_run_id, recommendation_type, ingredient_id,
       as_of_date, target_date, suggested_quantity, suggested_unit_id, estimated_savings,
       confidence, explanation, evidence, status)
    VALUES
      (md5(t.id::text || ':recommendation:2')::uuid, t.id, v_branch, v_run, 'purchase_quantity',
       v_ing_milk, current_date, current_date + 7, 12000, v_unit_ml, 180000, 0.84,
       'Perkiraan penjualan naik. Tambah pembelian susu cair untuk menjaga ketersediaan.',
       '{"source": "demo-seed", "driver": "forecast"}'::jsonb, 'new')
    ON CONFLICT DO NOTHING;

    INSERT INTO app.recommendations
      (id, tenant_id, branch_id, forecast_run_id, recommendation_type, product_id,
       as_of_date, target_date, suggested_quantity, suggested_unit_id, estimated_savings,
       confidence, explanation, evidence, status)
    VALUES
      (md5(t.id::text || ':recommendation:3')::uuid, t.id, v_branch, v_run, 'waste_risk',
       v_prod_toast, current_date, current_date + 3, 20, v_unit_pcs, 90000, 0.72,
       'Roti bakar berisiko tersisa. Pertimbangkan promo bundling hari ini.',
       '{"source": "demo-seed", "driver": "waste"}'::jsonb, 'new')
    ON CONFLICT DO NOTHING;

    -- ── Traceability ───────────────────────────────────────────────────────
    INSERT INTO app.supplier_certifications
      (id, tenant_id, supplier_id, certification_name, certificate_number, issuer,
       issued_at, expires_at, verification_status, verified_at, verification_notes, document_uri)
    VALUES
      (md5(t.id::text || ':certification:halal')::uuid, t.id, v_supplier, 'Halal',
       'HALAL-DEMO-001', 'BPJPH', current_date - 60, current_date + 300,
       'verified', now(), 'Terverifikasi untuk data demo.', 'https://example.com/sertifikat/halal')
    ON CONFLICT DO NOTHING;

    v_batch := md5(t.id::text || ':batch:1')::uuid;
    INSERT INTO app.product_batches
      (id, tenant_id, branch_id, product_id, batch_code, produced_at, expires_at,
       quantity, status, created_by)
    VALUES
      (v_batch, t.id, v_branch, v_prod_coffee, 'BATCH-DEMO-001',
       now() - interval '1 day', current_date + 7, 50, 'released', v_user)
    ON CONFLICT DO NOTHING;
    SELECT id INTO v_batch FROM app.product_batches
    WHERE tenant_id = t.id AND branch_id = v_branch AND batch_code = 'BATCH-DEMO-001' LIMIT 1;

    INSERT INTO app.batch_ingredients
      (id, tenant_id, batch_id, ingredient_id, ingredient_lot_id, quantity_used)
    VALUES
      (md5(t.id::text || ':batch:1:ingredient:coffee')::uuid, t.id, v_batch,
       v_ing_coffee, v_lot_coffee, 500)
    ON CONFLICT DO NOTHING;

    v_qr_hash := encode(digest('demo-qr:' || t.id::text || ':batch:1', 'sha256'), 'hex');
    INSERT INTO app.product_qr_tokens
      (id, tenant_id, batch_id, token_hash, is_active)
    VALUES
      (md5(t.id::text || ':qr:1')::uuid, t.id, v_batch, v_qr_hash, true)
    ON CONFLICT DO NOTHING;

    -- ── Extra member so "Anggota" and "Keanggotaan" have rows ──────────────
    v_staff_email := 'kasir.' || substr(md5(t.id::text), 1, 8) || '@omzetly.demo';
    v_staff := md5(t.id::text || ':user:staff')::uuid;
    INSERT INTO app.users (id, email, display_name, password_hash, status, email_verified_at)
    VALUES
      (v_staff, v_staff_email, 'Kasir Demo',
       '$2b$10$AWKwWRK5ijCm4PlhSXFtAewWm/rbTBadDWV3jN3Y4PYqZ5/DITlmO', 'active', now())
    ON CONFLICT DO NOTHING;
    SELECT id INTO v_staff FROM app.users WHERE lower(email) = lower(v_staff_email) LIMIT 1;
    UPDATE app.users
    SET email_verified_at = COALESCE(email_verified_at, now())
    WHERE id = v_staff;

    INSERT INTO app.tenant_memberships
      (id, tenant_id, user_id, role, status, invited_by, joined_at)
    VALUES
      (md5(t.id::text || ':membership:staff')::uuid, t.id, v_staff, 'cashier', 'active',
       v_user, now())
    ON CONFLICT DO NOTHING;

    -- ── Audit log ──────────────────────────────────────────────────────────
    IF NOT EXISTS (SELECT 1 FROM app.audit_log WHERE tenant_id = t.id) THEN
      INSERT INTO app.audit_log
        (tenant_id, actor_user_id, action, entity_table, entity_id, metadata)
      VALUES
        (t.id, v_user, 'seed', 'products', v_prod_coffee, '{"source": "demo-seed"}'::jsonb),
        (t.id, v_user, 'seed', 'sales', v_sale, '{"source": "demo-seed"}'::jsonb),
        (t.id, v_user, 'seed', 'recommendations', NULL, '{"source": "demo-seed"}'::jsonb);
    END IF;
  END LOOP;
END $$;

COMMIT;
