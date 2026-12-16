-- Allow reads of published testimonials only when no tenant context is set
-- (public landing carousel). Tenant-authenticated requests keep tenant_isolation.

BEGIN;

SET search_path TO app, public;

DROP POLICY IF EXISTS public_testimonials_read ON testimonials;
CREATE POLICY public_testimonials_read ON testimonials
  FOR SELECT
  USING (app.current_tenant_id() IS NULL AND is_published = true);

COMMIT;
