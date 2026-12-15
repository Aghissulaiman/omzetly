-- User testimonials (1 per account) + support access policies for tenant users.

BEGIN;

SET search_path TO app, public;

CREATE TABLE IF NOT EXISTS testimonials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating integer NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment text,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id)
);

CREATE INDEX IF NOT EXISTS testimonials_created_idx ON testimonials(created_at DESC);
CREATE INDEX IF NOT EXISTS testimonials_rating_idx ON testimonials(rating, created_at DESC);

DROP TRIGGER IF EXISTS testimonials_set_updated_at ON testimonials;
CREATE TRIGGER testimonials_set_updated_at
  BEFORE UPDATE ON testimonials
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE testimonials ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_attachments ENABLE ROW LEVEL SECURITY;

-- Tenant users can manage their own tenant's support tickets/messages/attachments.
DROP POLICY IF EXISTS tenant_isolation ON testimonials;
CREATE POLICY tenant_isolation ON testimonials
  USING (tenant_id = app.current_tenant_id())
  WITH CHECK (tenant_id = app.current_tenant_id());

DROP POLICY IF EXISTS tenant_isolation ON support_tickets;
CREATE POLICY tenant_isolation ON support_tickets
  USING (tenant_id = app.current_tenant_id())
  WITH CHECK (tenant_id = app.current_tenant_id());

DROP POLICY IF EXISTS tenant_isolation ON support_messages;
CREATE POLICY tenant_isolation ON support_messages
  USING (EXISTS (
    SELECT 1 FROM support_tickets t
    WHERE t.id = support_messages.ticket_id
      AND t.tenant_id = app.current_tenant_id()
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM support_tickets t
    WHERE t.id = support_messages.ticket_id
      AND t.tenant_id = app.current_tenant_id()
  ));

DROP POLICY IF EXISTS tenant_isolation ON support_attachments;
CREATE POLICY tenant_isolation ON support_attachments
  USING (EXISTS (
    SELECT 1 FROM support_tickets t
    WHERE t.id = support_attachments.ticket_id
      AND t.tenant_id = app.current_tenant_id()
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM support_tickets t
    WHERE t.id = support_attachments.ticket_id
      AND t.tenant_id = app.current_tenant_id()
  ));

-- Platform admin full access.
DO $$
DECLARE
  t text;
BEGIN
  FOR t IN SELECT unnest(ARRAY['testimonials','support_tickets','support_messages','support_attachments']) LOOP
    EXECUTE format('DROP POLICY IF EXISTS platform_admin_access ON app.%I', t);
    EXECUTE format(
      'CREATE POLICY platform_admin_access ON app.%I USING (app.is_platform_admin()) WITH CHECK (app.is_platform_admin())',
      t
    );
  END LOOP;
END $$;

COMMIT;
