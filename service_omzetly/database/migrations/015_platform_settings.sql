-- Platform-wide configuration for the Omzetly admin console.

BEGIN;

SET search_path TO app, public;

CREATE TABLE IF NOT EXISTS platform_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by uuid REFERENCES users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO platform_settings (key, value)
VALUES (
  'platform',
  '{"platformName":"Omzetly","supportEmail":"","defaultTimezone":"Asia/Jakarta","defaultCurrency":"IDR","maintenanceMode":false,"allowRegistration":true}'::jsonb
)
ON CONFLICT (key) DO NOTHING;

COMMIT;
