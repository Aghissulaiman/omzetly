-- Subscription checkout, plan details, and Midtrans payment state.

BEGIN;

SET search_path TO app, public;

-- ─── Plan details ─────────────────────────────────────────────────────────────
-- Plans were originally monthly-only. These fields let the platform console
-- describe a package and choose its billing period without a new migration.

ALTER TABLE plans
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS duration_days integer NOT NULL DEFAULT 30,
  ADD COLUMN IF NOT EXISTS sort_order integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_featured boolean NOT NULL DEFAULT false;

ALTER TABLE plans DROP CONSTRAINT IF EXISTS plans_duration_days_check;
ALTER TABLE plans
  ADD CONSTRAINT plans_duration_days_check CHECK (duration_days > 0);

UPDATE plans
SET description = CASE code
  WHEN 'free' THEN 'Untuk mencoba Omzetly dengan fitur dasar.'
  WHEN 'pro' THEN 'Untuk usaha yang sedang berkembang dan butuh laporan lengkap.'
  WHEN 'enterprise' THEN 'Untuk bisnis multi cabang dengan kebutuhan integrasi.'
  ELSE description
END
WHERE description IS NULL AND code IN ('free', 'pro', 'enterprise');

UPDATE plans
SET sort_order = CASE code WHEN 'free' THEN 10 WHEN 'pro' THEN 20 WHEN 'enterprise' THEN 30 ELSE sort_order END,
    is_featured = CASE WHEN code = 'pro' THEN true ELSE is_featured END
WHERE code IN ('free', 'pro', 'enterprise');

-- New registrations must choose a paid package. Existing tenants keep their
-- current subscription; platform admins can reactivate the free plan later.
UPDATE plans SET is_active = false WHERE code = 'free' AND is_active = true;

-- ─── Subscription payment state ───────────────────────────────────────────────

ALTER TABLE subscriptions DROP CONSTRAINT IF EXISTS subscriptions_status_check;
ALTER TABLE subscriptions
  ADD CONSTRAINT subscriptions_status_check
  CHECK (status IN ('trialing', 'active', 'past_due', 'canceled', 'pending', 'expired'));

ALTER TABLE subscriptions
  ADD COLUMN IF NOT EXISTS midtrans_order_id text,
  ADD COLUMN IF NOT EXISTS midtrans_transaction_id text,
  ADD COLUMN IF NOT EXISTS midtrans_status text,
  ADD COLUMN IF NOT EXISTS payment_type text,
  ADD COLUMN IF NOT EXISTS snap_token text,
  ADD COLUMN IF NOT EXISTS snap_redirect_url text,
  ADD COLUMN IF NOT EXISTS price_amount numeric(14, 2),
  ADD COLUMN IF NOT EXISTS period_days integer;

ALTER TABLE subscriptions DROP CONSTRAINT IF EXISTS subscriptions_period_days_check;
ALTER TABLE subscriptions
  ADD CONSTRAINT subscriptions_period_days_check
  CHECK (period_days IS NULL OR period_days > 0);

CREATE UNIQUE INDEX IF NOT EXISTS subscriptions_midtrans_order_idx
  ON subscriptions(midtrans_order_id)
  WHERE midtrans_order_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS subscriptions_tenant_status_idx
  ON subscriptions(tenant_id, status);

-- ─── Invoice payment references ───────────────────────────────────────────────

ALTER TABLE invoices
  ADD COLUMN IF NOT EXISTS midtrans_order_id text,
  ADD COLUMN IF NOT EXISTS midtrans_transaction_id text,
  ADD COLUMN IF NOT EXISTS plan_id uuid REFERENCES plans(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS period_days integer;

ALTER TABLE invoices DROP CONSTRAINT IF EXISTS invoices_period_days_check;
ALTER TABLE invoices
  ADD CONSTRAINT invoices_period_days_check CHECK (period_days IS NULL OR period_days > 0);

CREATE UNIQUE INDEX IF NOT EXISTS invoices_midtrans_order_idx
  ON invoices(midtrans_order_id)
  WHERE midtrans_order_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS invoices_tenant_status_idx
  ON invoices(tenant_id, status);

-- ─── Backfill existing subscriptions ─────────────────────────────────────────

UPDATE subscriptions s
SET price_amount = p.price_monthly,
    period_days = COALESCE(s.period_days, p.duration_days)
FROM plans p
WHERE s.plan_id = p.id
  AND (s.price_amount IS NULL OR s.period_days IS NULL);

UPDATE subscriptions
SET status = 'expired'
WHERE status IN ('active', 'trialing', 'past_due')
  AND current_period_end IS NOT NULL
  AND current_period_end <= now();

-- Existing tenants should not be locked out when this feature is deployed.
-- Tenants created after this migration (new registrations) must pay first.
WITH fallback AS (
  SELECT id, price_monthly, duration_days
  FROM plans
  WHERE is_active = true AND price_monthly > 0
  ORDER BY sort_order ASC, price_monthly ASC
  LIMIT 1
)
INSERT INTO subscriptions
  (id, tenant_id, plan_id, status, started_at, current_period_end, price_amount, period_days)
SELECT
  gen_random_uuid(),
  t.id,
  f.id,
  'active',
  now(),
  now() + (f.duration_days || ' days')::interval,
  f.price_monthly,
  f.duration_days
FROM tenants t
CROSS JOIN fallback f
WHERE NOT EXISTS (
  SELECT 1 FROM subscriptions s WHERE s.tenant_id = t.id
)
ON CONFLICT (tenant_id) DO NOTHING;

COMMIT;
