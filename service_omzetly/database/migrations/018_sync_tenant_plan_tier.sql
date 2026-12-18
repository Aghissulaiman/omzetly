-- Sinkronkan tier akses tenant dengan paket langganan aktif.
-- Paket yang memuat fitur ADVANCE (mis. Enterprise/Pro) menaikkan tier tenant
-- ke 'advance' agar menu & modul di aplikasi kasir mengikuti isi paket.
-- Migration ini hanya menaikkan tier; penurunan dilakukan saat aktivasi paket.

BEGIN;

SET search_path TO app, public;

UPDATE tenants t
SET plan_tier = 'advance'
WHERE t.plan_tier <> 'advance'
  AND EXISTS (
    SELECT 1
    FROM subscriptions s
    JOIN plans p ON p.id = s.plan_id
    CROSS JOIN LATERAL jsonb_array_elements_text(p.features) AS f(label)
    WHERE s.tenant_id = t.id
      AND s.status IN ('active', 'trialing')
      AND f.label IN (
        'Reservasi',
        'Penerimaan barang',
        'Purchase order',
        'Saldo stok',
        'Mutasi stok',
        'Waste',
        'Resep',
        'Ingredient',
        'Konversi satuan',
        'Supplier',
        'Lokasi',
        'Cabang',
        'Omzet harian',
        'Produk terlaris',
        'Detail Penjualan',
        'Keuntungan per produk',
        'Nilai stok barang',
        'Saran untuk toko',
        'Catatan aktivitas',
        'Daftar bahan',
        'Sertifikat bahan',
        'Isi bahan per batch',
        'Kode pindai bahan',
        'Chat',
        'Atur akses peran'
      )
  );

COMMIT;
