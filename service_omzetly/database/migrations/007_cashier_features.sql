-- Cashier workspace additions: printers, reservations, and customer chat.
-- These tables back the cashier app menus so every page reads/writes real data.

BEGIN;

SET search_path TO app, public;

-- ─── Printer settings ─────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS printers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  branch_id uuid,
  name text NOT NULL,
  connection_type text NOT NULL DEFAULT 'network'
    CHECK (connection_type IN ('network', 'usb', 'bluetooth', 'browser')),
  address text,
  paper_width integer NOT NULL DEFAULT 80 CHECK (paper_width IN (58, 80)),
  is_default boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, branch_id) REFERENCES branches(tenant_id, id)
);

CREATE INDEX IF NOT EXISTS printers_tenant_idx ON printers(tenant_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS printers_default_uq
  ON printers(tenant_id) WHERE is_default AND is_active;

-- ─── Reservations ─────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  branch_id uuid NOT NULL,
  customer_name text NOT NULL,
  customer_phone text,
  party_size integer NOT NULL DEFAULT 2 CHECK (party_size > 0),
  reserved_at timestamptz NOT NULL,
  duration_minutes integer NOT NULL DEFAULT 120 CHECK (duration_minutes BETWEEN 15 AND 720),
  table_label text,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'confirmed', 'seated', 'completed', 'cancelled', 'no_show')),
  notes text,
  created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, branch_id) REFERENCES branches(tenant_id, id)
);

CREATE INDEX IF NOT EXISTS reservations_schedule_idx
  ON reservations(tenant_id, branch_id, reserved_at DESC);
CREATE INDEX IF NOT EXISTS reservations_status_idx
  ON reservations(tenant_id, status, reserved_at);

-- ─── Customer chat inbox ──────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS chat_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  branch_id uuid,
  customer_name text NOT NULL,
  customer_phone text,
  channel text NOT NULL DEFAULT 'whatsapp'
    CHECK (channel IN ('whatsapp', 'web', 'instagram', 'other')),
  status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'pending', 'resolved')),
  last_message text,
  last_message_at timestamptz,
  unread_count integer NOT NULL DEFAULT 0 CHECK (unread_count >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, branch_id) REFERENCES branches(tenant_id, id)
);

CREATE INDEX IF NOT EXISTS chat_threads_inbox_idx
  ON chat_threads(tenant_id, status, last_message_at DESC);

CREATE TABLE IF NOT EXISTS chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  thread_id uuid NOT NULL,
  sender text NOT NULL DEFAULT 'store' CHECK (sender IN ('customer', 'store', 'system')),
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, thread_id) REFERENCES chat_threads(tenant_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS chat_messages_thread_idx
  ON chat_messages(tenant_id, thread_id, created_at ASC);

-- ─── updated_at maintenance ───────────────────────────────────────────────────

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['printers', 'reservations', 'chat_threads'] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_trigger
      WHERE tgname = t || '_set_updated_at'
    ) THEN
      EXECUTE format(
        'CREATE TRIGGER %I_set_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION app.set_updated_at()',
        t, t
      );
    END IF;
  END LOOP;
END $$;

-- ─── Row-level security ───────────────────────────────────────────────────────

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['printers', 'reservations', 'chat_threads', 'chat_messages'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'app' AND tablename = t AND policyname = 'tenant_isolation'
    ) THEN
      EXECUTE format(
        'CREATE POLICY tenant_isolation ON %I USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id())',
        t
      );
    END IF;
  END LOOP;
END $$;

COMMIT;
