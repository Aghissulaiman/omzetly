-- Track whether the post-registration business profile (onboarding step 3) is complete.

BEGIN;

SET search_path TO app, public;

ALTER TABLE tenants ADD COLUMN IF NOT EXISTS onboarding_completed_at timestamptz;

-- Tenants created before this flow already have their business profile.
UPDATE tenants
SET onboarding_completed_at = created_at
WHERE onboarding_completed_at IS NULL;

COMMIT;
