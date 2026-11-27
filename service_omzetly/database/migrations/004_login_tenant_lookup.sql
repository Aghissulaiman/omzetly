-- Allow pre-login membership lookup to read tenant names.
-- Normal requests always have a tenant context, so this exception applies only
-- to the authentication phase where app.current_tenant_id() is still NULL.

BEGIN;

SET search_path TO app, public;

CREATE POLICY tenants_login_lookup ON tenants
  FOR SELECT USING (
    app.current_tenant_id() IS NULL
    AND EXISTS (
      SELECT 1 FROM tenant_memberships m
      WHERE m.tenant_id = tenants.id
        AND m.user_id = app.current_user_id()
        AND m.status = 'active'
    )
  );

COMMIT;
