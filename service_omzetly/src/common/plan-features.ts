/**
 * Fitur yang hanya tersedia di tier ADVANCE. Daftar ini harus selaras dengan
 * `minPlan: "advance"` di cashier_omzetly/components/layout/nav-config.ts.
 *
 * Dipakai untuk menurunkan tier tenant dari paket langganan yang aktif:
 * jika paket memuat salah satu fitur ini, tenant dianggap ADVANCE.
 */
export const ADVANCE_FEATURES = new Set<string>([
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
  'Margin produk',
  'Valuasi stok',
  'Rekomendasi',
  'Audit log',
  'Batch',
  'Sertifikasi',
  'Komposisi batch',
  'QR token',
  'Chat',
  'Izin peran',
]);

export function asStringFeatures(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

export function derivePlanTier(
  features: string[],
  fallback: 'lite' | 'advance' = 'lite',
): 'lite' | 'advance' {
  if (features.length === 0) return fallback;
  return features.some((feature) => ADVANCE_FEATURES.has(feature)) ? 'advance' : 'lite';
}
