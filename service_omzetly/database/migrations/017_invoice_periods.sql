-- Track each paid invoice's own active window so multiple periods (e.g. trial
-- and a paid plan) can run concurrently and be shown separately instead of
-- being added together.

BEGIN;

SET search_path TO app, public;

ALTER TABLE invoices
  ADD COLUMN IF NOT EXISTS activated_at timestamptz,
  ADD COLUMN IF NOT EXISTS expires_at timestamptz;

UPDATE invoices
SET activated_at = COALESCE(paid_at, created_at),
    expires_at = COALESCE(paid_at, created_at) + make_interval(days => COALESCE(period_days, 30))
WHERE status = 'paid'
  AND (activated_at IS NULL OR expires_at IS NULL);

CREATE INDEX IF NOT EXISTS invoices_period_window_idx
  ON invoices(tenant_id, expires_at)
  WHERE status = 'paid';

-- Recompute the subscription end from the latest paid period. This also
-- corrects rows that were previously "stacked" into one long total.
UPDATE subscriptions s
SET current_period_end = sub.max_expires
FROM (
  SELECT subscription_id, MAX(expires_at) AS max_expires
  FROM invoices
  WHERE status = 'paid' AND expires_at IS NOT NULL
  GROUP BY subscription_id
) sub
WHERE s.id = sub.subscription_id
  AND s.current_period_end IS DISTINCT FROM sub.max_expires;

COMMIT;
