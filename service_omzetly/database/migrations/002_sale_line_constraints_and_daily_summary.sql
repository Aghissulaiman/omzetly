-- Fix monetary rounding on sale lines and add a unified daily business summary view.
--
-- sale_line totals are stored as numeric(14,2) while quantity is numeric(18,4).
-- The initial checks compared the rounded column against an unrounded product,
-- which rejected legitimate fractional quantities. Both checks are replaced with
-- explicit round(..., 2) expressions.

BEGIN;

SET search_path TO app, public;

DO $$
DECLARE
  c record;
BEGIN
  FOR c IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'app.sale_lines'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%quantity%'
      AND (
        pg_get_constraintdef(oid) LIKE '%discount_amount%'
        OR pg_get_constraintdef(oid) LIKE '%line_total%'
      )
  LOOP
    EXECUTE format('ALTER TABLE app.sale_lines DROP CONSTRAINT %I', c.conname);
  END LOOP;
END $$;

ALTER TABLE app.sale_lines
  ADD CONSTRAINT sale_lines_discount_within_gross_ck
  CHECK (discount_amount <= round(quantity * unit_price, 2));

ALTER TABLE app.sale_lines
  ADD CONSTRAINT sale_lines_total_math_ck
  CHECK (line_total = round(quantity * unit_price, 2) - discount_amount + tax_amount);

CREATE OR REPLACE VIEW app.daily_business_summary AS
WITH business_days AS (
  SELECT tenant_id, branch_id, business_date FROM app.daily_sales_summary
  UNION
  SELECT tenant_id, branch_id, business_date FROM app.daily_expense_summary
  UNION
  SELECT tenant_id, branch_id, business_date FROM app.daily_waste_summary
)
SELECT
  d.tenant_id,
  d.branch_id,
  d.business_date,
  coalesce(s.transaction_count, 0) AS transaction_count,
  coalesce(s.gross_sales, 0)::numeric(16,2) AS gross_sales,
  coalesce(s.discounts, 0)::numeric(16,2) AS discounts,
  coalesce(s.net_sales, 0)::numeric(16,2) AS net_sales,
  coalesce(e.total_expenses, 0)::numeric(16,2) AS recorded_expenses,
  (coalesce(s.net_sales, 0) - coalesce(e.total_expenses, 0))::numeric(16,2)
    AS sales_less_recorded_expenses_before_cogs,
  coalesce(w.estimated_waste_loss, 0)::numeric(16,2) AS estimated_waste_loss
FROM business_days d
LEFT JOIN app.daily_sales_summary s
  ON s.tenant_id = d.tenant_id
 AND s.branch_id = d.branch_id
 AND s.business_date = d.business_date
LEFT JOIN app.daily_expense_summary e
  ON e.tenant_id = d.tenant_id
 AND e.branch_id = d.branch_id
 AND e.business_date = d.business_date
LEFT JOIN app.daily_waste_summary w
  ON w.tenant_id = d.tenant_id
 AND w.branch_id = d.branch_id
 AND w.business_date = d.business_date;

COMMIT;
