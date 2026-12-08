-- Omzetly Platform Admin: auth, support tickets, billing, announcements, audit.
-- These tables back the separate `fe_omzetly` admin console.

BEGIN;

SET search_path TO app, public;

-- ─── Platform admin identity ──────────────────────────────────────────────────

CREATE TABLE platform_admins (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'admin' CHECK (role IN ('superadmin', 'admin', 'support', 'finance')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Login/activity events are used for DAU, MAU, retention and the activity chart.
CREATE TABLE user_login_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tenant_id uuid REFERENCES tenants(id) ON DELETE SET NULL,
  context text NOT NULL DEFAULT 'tenant' CHECK (context IN ('tenant', 'platform')),
  ip_address inet,
  user_agent text,
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX user_login_events_time_idx ON user_login_events(occurred_at DESC);
CREATE INDEX user_login_events_user_time_idx ON user_login_events(user_id, occurred_at DESC);

-- ─── Support / complaint tickets ──────────────────────────────────────────────

CREATE TABLE support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES tenants(id) ON DELETE SET NULL,
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  subject text NOT NULL,
  category text NOT NULL DEFAULT 'other'
    CHECK (category IN ('bug', 'payment', 'feature_request', 'account', 'other')),
  status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
  priority text NOT NULL DEFAULT 'normal'
    CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  assigned_admin_id uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX support_tickets_status_idx ON support_tickets(status, updated_at DESC);
CREATE INDEX support_tickets_tenant_idx ON support_tickets(tenant_id, created_at DESC);

CREATE TABLE support_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  author_type text NOT NULL CHECK (author_type IN ('user', 'admin', 'system')),
  author_id uuid REFERENCES users(id) ON DELETE SET NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX support_messages_ticket_idx ON support_messages(ticket_id, created_at);

CREATE TABLE support_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  message_id uuid REFERENCES support_messages(id) ON DELETE CASCADE,
  filename text NOT NULL,
  mime_type text NOT NULL DEFAULT 'image/png',
  size_bytes integer,
  data_url text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX support_attachments_ticket_idx ON support_attachments(ticket_id);
CREATE INDEX support_attachments_message_idx ON support_attachments(message_id);

-- ─── Subscription & billing ───────────────────────────────────────────────────

CREATE TABLE plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  price_monthly numeric(14, 2) NOT NULL DEFAULT 0 CHECK (price_monthly >= 0),
  features jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  plan_id uuid NOT NULL REFERENCES plans(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('trialing', 'active', 'past_due', 'canceled')),
  started_at timestamptz NOT NULL DEFAULT now(),
  current_period_end timestamptz,
  canceled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id)
);
CREATE INDEX subscriptions_plan_idx ON subscriptions(plan_id, status);
CREATE INDEX subscriptions_status_idx ON subscriptions(status, current_period_end);

CREATE TABLE invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  subscription_id uuid REFERENCES subscriptions(id) ON DELETE SET NULL,
  number text NOT NULL UNIQUE,
  amount numeric(14, 2) NOT NULL CHECK (amount >= 0),
  status text NOT NULL DEFAULT 'unpaid'
    CHECK (status IN ('draft', 'unpaid', 'paid', 'void', 'refunded')),
  issued_at timestamptz NOT NULL DEFAULT now(),
  due_at timestamptz,
  paid_at timestamptz,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX invoices_time_idx ON invoices(issued_at DESC);
CREATE INDEX invoices_status_idx ON invoices(status, issued_at DESC);
CREATE INDEX invoices_tenant_idx ON invoices(tenant_id, issued_at DESC);

CREATE TABLE promo_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  description text,
  discount_type text NOT NULL CHECK (discount_type IN ('percent', 'fixed')),
  discount_value numeric(14, 2) NOT NULL CHECK (discount_value > 0),
  max_uses integer CHECK (max_uses IS NULL OR max_uses > 0),
  uses integer NOT NULL DEFAULT 0 CHECK (uses >= 0),
  valid_until timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE promo_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  promo_code_id uuid NOT NULL REFERENCES promo_codes(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  invoice_id uuid REFERENCES invoices(id) ON DELETE SET NULL,
  redeemed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (promo_code_id, tenant_id)
);

-- ─── Broadcast announcements ──────────────────────────────────────────────────

CREATE TABLE announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  body text NOT NULL,
  type text NOT NULL DEFAULT 'info'
    CHECK (type IN ('info', 'maintenance', 'feature', 'warning')),
  audience text NOT NULL DEFAULT 'all'
    CHECK (audience IN ('all', 'free', 'pro', 'enterprise')),
  is_active boolean NOT NULL DEFAULT true,
  starts_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at IS NULL OR ends_at >= starts_at)
);
CREATE INDEX announcements_active_idx ON announcements(is_active, starts_at, ends_at);

-- ─── Platform admin audit trail ───────────────────────────────────────────────

CREATE TABLE platform_audit_logs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  admin_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip_address inet,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX platform_audit_logs_time_idx ON platform_audit_logs(created_at DESC);
CREATE INDEX platform_audit_logs_action_idx ON platform_audit_logs(action, created_at DESC);

-- ─── updated_at triggers ──────────────────────────────────────────────────────

CREATE TRIGGER support_tickets_set_updated_at
  BEFORE UPDATE ON support_tickets
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();
CREATE TRIGGER plans_set_updated_at
  BEFORE UPDATE ON plans
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();
CREATE TRIGGER subscriptions_set_updated_at
  BEFORE UPDATE ON subscriptions
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();
CREATE TRIGGER promo_codes_set_updated_at
  BEFORE UPDATE ON promo_codes
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();
CREATE TRIGGER announcements_set_updated_at
  BEFORE UPDATE ON announcements
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

-- ─── Cross-tenant access for platform admins ──────────────────────────────────
-- Tenant RLS policies stay strict for normal users. Platform requests set
-- app.platform_admin=true and are allowed to read/write every tenant row.

CREATE OR REPLACE FUNCTION app.is_platform_admin()
RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT coalesce(current_setting('app.platform_admin', true), 'false') = 'true'
$$;

DO $$
DECLARE
  t text;
BEGIN
  FOR t IN
    SELECT c.table_name
    FROM information_schema.columns c
    JOIN information_schema.tables tb
      ON tb.table_schema = c.table_schema
     AND tb.table_name = c.table_name
     AND tb.table_type = 'BASE TABLE'
    WHERE c.table_schema = 'app'
      AND c.column_name = 'tenant_id'
      AND c.table_name <> 'schema_migrations'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS platform_admin_access ON app.%I', t);
    EXECUTE format(
      'CREATE POLICY platform_admin_access ON app.%I USING (app.is_platform_admin()) WITH CHECK (app.is_platform_admin())',
      t
    );
  END LOOP;
END $$;

DROP POLICY IF EXISTS platform_admin_access ON tenants;
CREATE POLICY platform_admin_access ON tenants
  USING (app.is_platform_admin())
  WITH CHECK (app.is_platform_admin());

COMMIT;
