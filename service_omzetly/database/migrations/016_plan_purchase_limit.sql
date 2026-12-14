ALTER TABLE plans
  ADD COLUMN IF NOT EXISTS max_purchases_per_tenant integer;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'plans_max_purchases_per_tenant_check'
  ) THEN
    ALTER TABLE plans
      ADD CONSTRAINT plans_max_purchases_per_tenant_check
      CHECK (max_purchases_per_tenant IS NULL OR max_purchases_per_tenant > 0);
  END IF;
END $$;

-- Paket gratis default hanya bisa dipakai 1x per tenant/akun.
UPDATE plans
SET max_purchases_per_tenant = 1
WHERE price_monthly = 0
  AND max_purchases_per_tenant IS NULL;
