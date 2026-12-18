-- Platform admin demo data for `fe_omzetly`.
-- Login: admin@omzetly.demo / Admin123!
-- Idempotent: all rows use deterministic IDs or natural keys.

BEGIN;

SET search_path TO app, public;

-- ─── Platform admin account ───────────────────────────────────────────────────

INSERT INTO users (id, email, display_name, password_hash, status, last_login_at, email_verified_at)
VALUES (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'shyfafelian700@gmail.com',
  'Admin Platform',
  '$2b$10$S44Uv9taiRe9.KPxTc2fWOB.AFcdyzx5W6j4Kj7qEkbswhURriOCO',
  'active',
  now(),
  now()
)
ON CONFLICT (id) DO NOTHING;

UPDATE users
SET email_verified_at = COALESCE(email_verified_at, now())
WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

INSERT INTO platform_admins (user_id, role)
VALUES ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'superadmin')
ON CONFLICT (user_id) DO NOTHING;

-- ─── Plans & subscriptions ────────────────────────────────────────────────────

INSERT INTO plans
  (id, code, name, description, price_monthly, duration_days, features, is_active, sort_order, is_featured)
VALUES
  ('bbbbbbbb-bbbb-4bbb-8bbb-000000000001', 'free', 'Free',
   'Untuk mencoba Omzetly dengan fitur dasar.', 0, 30,
   '["1 cabang","Kasir & stok dasar","Laporan harian"]'::jsonb, false, 10, false),
  ('bbbbbbbb-bbbb-4bbb-8bbb-000000000002', 'pro', 'Pro',
   'Untuk usaha yang sedang berkembang dan butuh laporan lengkap.', 149000, 30,
   '["Multi cabang","Laporan lengkap","Perkiraan penjualan & saran toko","Prioritas support"]'::jsonb, true, 20, true),
  ('bbbbbbbb-bbbb-4bbb-8bbb-000000000003', 'enterprise', 'Enterprise',
   'Untuk bisnis multi cabang dengan kebutuhan integrasi.', 499000, 30,
   '["Semua fitur Pro","Traceability","API & integrasi","Dedicated support"]'::jsonb, true, 30, false)
ON CONFLICT (code) DO NOTHING;

UPDATE subscriptions s
SET price_amount = p.price_monthly, period_days = p.duration_days
FROM plans p
WHERE s.plan_id = p.id
  AND (s.price_amount IS NULL OR s.period_days IS NULL);

-- Seed demo subscription ONLY for the demo tenant.
-- Do NOT auto-create demo subscriptions for real/new tenants.
INSERT INTO subscriptions (id, tenant_id, plan_id, status, started_at, current_period_end)
SELECT
  md5(t.id::text || '-subscription')::uuid,
  t.id,
  'bbbbbbbb-bbbb-4bbb-8bbb-000000000002'::uuid, -- Pro for demo tenant
  CASE WHEN t.status = 'active' THEN 'active' ELSE 'past_due' END,
  now() - interval '90 days',
  now() + interval '30 days'
FROM tenants t
WHERE t.id = '11111111-1111-4111-8111-111111111111'::uuid
ON CONFLICT (tenant_id) DO NOTHING;

-- ─── Invoices ─────────────────────────────────────────────────────────────────

INSERT INTO invoices (id, tenant_id, subscription_id, number, amount, status, issued_at, due_at, paid_at, items, plan_id, period_days)
SELECT
  md5(t.id::text || '-invoice-' || m.offset_month)::uuid,
  t.id,
  s.id,
  'INV-' || to_char(now() - (m.offset_month || ' months')::interval, 'YYYYMM') || '-' || substr(t.id::text, 1, 8),
  p.price_monthly,
  CASE WHEN m.offset_month = 0 THEN 'unpaid' ELSE 'paid' END,
  date_trunc('month', now() - (m.offset_month || ' months')::interval) + interval '3 days',
  date_trunc('month', now() - (m.offset_month || ' months')::interval) + interval '10 days',
  CASE WHEN m.offset_month = 0 THEN NULL
       ELSE date_trunc('month', now() - (m.offset_month || ' months')::interval) + interval '5 days' END,
  jsonb_build_array(jsonb_build_object('description', p.name || ' plan', 'amount', p.price_monthly)),
  s.plan_id,
  s.period_days
FROM tenants t
JOIN subscriptions s ON s.tenant_id = t.id
JOIN plans p ON p.id = s.plan_id
CROSS JOIN generate_series(0, 5) AS m(offset_month)
WHERE p.price_monthly > 0
  AND t.id = '11111111-1111-4111-8111-111111111111'::uuid
ON CONFLICT (number) DO NOTHING;

-- ─── Promo codes ──────────────────────────────────────────────────────────────

INSERT INTO promo_codes (id, code, description, discount_type, discount_value, max_uses, uses, valid_until, is_active)
VALUES
  ('ffffffff-ffff-4fff-8fff-000000000001', 'HEMAT20', 'Diskon 20% untuk paket Pro', 'percent', 20, 100, 12, now() + interval '60 days', true),
  ('ffffffff-ffff-4fff-8fff-000000000002', 'PRO50K', 'Potongan Rp50.000 untuk upgrade Pro', 'fixed', 50000, 50, 7, now() + interval '30 days', true),
  ('ffffffff-ffff-4fff-8fff-000000000003', 'LAUNCH10', 'Promo peluncuran 10%', 'percent', 10, 200, 34, now() - interval '10 days', false)
ON CONFLICT (code) DO NOTHING;

-- ─── Support tickets ──────────────────────────────────────────────────────────

INSERT INTO support_tickets (id, tenant_id, user_id, subject, category, status, priority, created_at, updated_at)
SELECT
  v.id::uuid,
  t.id,
  u.id,
  v.subject,
  v.category,
  v.status,
  v.priority,
  now() - (v.age_days || ' days')::interval,
  now() - (v.age_days || ' days')::interval + interval '2 hours'
FROM (VALUES
  ('cccccccc-cccc-4ccc-8ccc-000000000001', 'Tidak bisa cetak struk ke printer Bluetooth', 'bug', 'open', 'high', 1),
  ('cccccccc-cccc-4ccc-8ccc-000000000002', 'Pembayaran QRIS tidak masuk ke laporan', 'payment', 'in_progress', 'urgent', 2),
  ('cccccccc-cccc-4ccc-8ccc-000000000003', 'Minta fitur export laporan ke Excel', 'feature_request', 'open', 'normal', 4),
  ('cccccccc-cccc-4ccc-8ccc-000000000004', 'Akun kasir tidak bisa login setelah ganti HP', 'account', 'resolved', 'normal', 8),
  ('cccccccc-cccc-4ccc-8ccc-000000000005', 'Stok bahan tidak berkurang setelah transaksi', 'bug', 'in_progress', 'high', 12)
) AS v(id, subject, category, status, priority, age_days)
CROSS JOIN LATERAL (
  SELECT id FROM tenants ORDER BY created_at LIMIT 1
) t
CROSS JOIN LATERAL (
  SELECT id FROM users WHERE email = 'owner@omzetly.demo' LIMIT 1
) u
ON CONFLICT (id) DO NOTHING;

INSERT INTO support_messages (id, ticket_id, author_type, author_id, body, created_at)
SELECT
  v.id::uuid,
  v.ticket_id::uuid,
  v.author_type,
  CASE WHEN v.author_type = 'user' THEN (SELECT id FROM users WHERE email = 'owner@omzetly.demo')
       ELSE (SELECT id FROM users WHERE email = 'admin@omzetly.demo') END,
  v.body,
  now() - (v.age_hours || ' hours')::interval
FROM (VALUES
  ('dddddddd-dddd-4ddd-8ddd-000000000001', 'cccccccc-cccc-4ccc-8ccc-000000000001', 'user', 'Printer Bluetooth sudah pair, tapi saat cetak struk muncul error "device not found".', 26),
  ('dddddddd-dddd-4ddd-8ddd-000000000002', 'cccccccc-cccc-4ccc-8ccc-000000000001', 'admin', 'Terima kasih laporannya. Boleh kirim screenshot halaman printer?', 20),
  ('dddddddd-dddd-4ddd-8ddd-000000000003', 'cccccccc-cccc-4ccc-8ccc-000000000002', 'user', 'QRIS sukses di aplikasi bank, tetapi transaksi di kasir masih pending.', 50),
  ('dddddddd-dddd-4ddd-8ddd-000000000004', 'cccccccc-cccc-4ccc-8ccc-000000000003', 'user', 'Laporan harian butuh export Excel agar bisa dikirim ke investor.', 98),
  ('dddddddd-dddd-4ddd-8ddd-000000000005', 'cccccccc-cccc-4ccc-8ccc-000000000004', 'user', 'Setelah ganti HP, login kasir selalu gagal.', 194),
  ('dddddddd-dddd-4ddd-8ddd-000000000006', 'cccccccc-cccc-4ccc-8ccc-000000000005', 'user', 'Transaksi berhasil tetapi stok bahan baku tidak berubah.', 290),
  ('dddddddd-dddd-4ddd-8ddd-000000000007', 'cccccccc-cccc-4ccc-8ccc-000000000005', 'admin', 'Kami sedang cek proses pemotongan stok. Mohon tunggu update.', 240)
) AS v(id, ticket_id, author_type, body, age_hours)
ON CONFLICT (id) DO NOTHING;

INSERT INTO support_attachments (id, ticket_id, message_id, filename, mime_type, size_bytes, data_url)
VALUES (
  'eeeeeeee-eeee-4eee-8eee-000000000001',
  'cccccccc-cccc-4ccc-8ccc-000000000001',
  'dddddddd-dddd-4ddd-8ddd-000000000001',
  'screenshot-printer.svg',
  'image/svg+xml',
  620,
  'data:image/svg+xml;base64,' || encode(
    '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360"><rect width="640" height="360" fill="#f8fafc"/><rect x="40" y="40" width="560" height="280" rx="16" fill="#fff" stroke="#e2e8f0"/><rect x="72" y="72" width="240" height="18" rx="9" fill="#cbd5e1"/><rect x="72" y="108" width="420" height="12" rx="6" fill="#e2e8f0"/><rect x="72" y="136" width="360" height="12" rx="6" fill="#e2e8f0"/><rect x="72" y="190" width="496" height="72" rx="12" fill="#fef2f2" stroke="#fecaca"/><text x="96" y="234" font-family="Arial, sans-serif" font-size="20" fill="#b91c1c">Device not found</text></svg>',
    'base64'
  )
)
ON CONFLICT (id) DO NOTHING;

-- ─── Announcements ────────────────────────────────────────────────────────────

INSERT INTO announcements (id, title, body, type, audience, is_active, starts_at, ends_at, created_by)
VALUES
  ('eeeeeeee-eeee-4eee-8eee-000000000011', 'Maintenance terjadwal Minggu ini',
   'Layanan akan mengalami maintenance pada Minggu 02.00–03.00 WIB. Transaksi tetap tersimpan lokal.',
   'maintenance', 'all', true, now() - interval '1 day', now() + interval '7 days',
   'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  ('eeeeeeee-eeee-4eee-8eee-000000000012', 'Fitur baru: Prediksi stok',
   'Sekarang Anda bisa melihat prediksi kebutuhan stok 7 hari ke depan di menu Forecast.',
   'feature', 'pro', true, now() - interval '2 days', now() + interval '30 days',
   'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  ('eeeeeeee-eeee-4eee-8eee-000000000013', 'Promo upgrade Pro 20%',
   'Gunakan kode HEMAT20 untuk diskon 20% saat upgrade ke paket Pro. Berlaku sampai akhir bulan.',
   'info', 'free', true, now() - interval '3 days', now() + interval '20 days',
   'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
ON CONFLICT (id) DO NOTHING;

-- ─── Login activity for DAU/MAU/retention ─────────────────────────────────────

INSERT INTO user_login_events (user_id, tenant_id, context, occurred_at)
SELECT
  u.id,
  m.tenant_id,
  'tenant',
  now() - (d || ' days')::interval - interval '6 hours'
FROM users u
LEFT JOIN LATERAL (
  SELECT tenant_id FROM tenant_memberships WHERE user_id = u.id AND status = 'active' LIMIT 1
) m ON true
CROSS JOIN generate_series(0, 29) AS d
WHERE u.id <> 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  AND NOT EXISTS (SELECT 1 FROM user_login_events e WHERE e.user_id = u.id)
  AND (d = 0 OR abs(hashtext(u.id::text || d::text)) % 4 <> 0);

INSERT INTO user_login_events (user_id, tenant_id, context, occurred_at)
SELECT
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  NULL,
  'platform',
  now() - (d || ' days')::interval - interval '2 hours'
FROM generate_series(0, 29) AS d
WHERE NOT EXISTS (
  SELECT 1 FROM user_login_events e
  WHERE e.user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
);

-- ─── Platform audit log examples ──────────────────────────────────────────────

INSERT INTO platform_audit_logs (admin_user_id, action, entity_type, entity_id, details, ip_address)
SELECT
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  v.action,
  v.entity_type,
  v.entity_id,
  v.details::jsonb,
  '127.0.0.1'::inet
FROM (VALUES
  ('login', 'platform_auth', NULL, '{"method":"password"}'),
  ('ticket.reply', 'support_ticket', 'cccccccc-cccc-4ccc-8ccc-000000000001', '{"status":"in_progress"}'),
  ('plan.update', 'plan', 'bbbbbbbb-bbbb-4bbb-8bbb-000000000002', '{"priceMonthly":"149000"}'),
  ('announcement.create', 'announcement', 'eeeeeeee-eeee-4eee-8eee-000000000011', '{"type":"maintenance"}')
) AS v(action, entity_type, entity_id, details)
WHERE NOT EXISTS (SELECT 1 FROM platform_audit_logs);

COMMIT;
