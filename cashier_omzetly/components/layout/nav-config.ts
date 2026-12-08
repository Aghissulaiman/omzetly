export type NavItem = {
  href: string;
  label: string;
};

export type NavGroup = {
  id: string;
  title: string;
  items: NavItem[];
};

export const navGroups: NavGroup[] = [
  {
    id: "utama",
    title: "Utama",
    items: [{ href: "/dashboard", label: "Dashboard" }],
  },
  {
    id: "kasir",
    title: "Kasir",
    items: [
      { href: "/home", label: "Kasir" },
      { href: "/orders", label: "Pesanan" },
      { href: "/sales", label: "Riwayat" },
      { href: "/stock", label: "Stok" },
    ],
  },
  {
    id: "toko",
    title: "Toko",
    items: [
      { href: "/store", label: "Toko" },
      { href: "/printer", label: "Printer" },
      { href: "/reservations", label: "Reservasi" },
      { href: "/chat", label: "Chat" },
    ],
  },
  {
    id: "penjualan",
    title: "Penjualan",
    items: [
      { href: "/modules/sales", label: "Penjualan" },
      { href: "/modules/reports-daily", label: "Omzet harian" },
      { href: "/modules/reports-top-products", label: "Produk terlaris" },
    ],
  },
  {
    id: "master-data",
    title: "Master data",
    items: [
      { href: "/modules/products", label: "Produk" },
      { href: "/modules/categories", label: "Kategori" },
      { href: "/modules/ingredients", label: "Ingredient" },
      { href: "/modules/recipes", label: "Resep" },
      { href: "/modules/units", label: "Satuan" },
      { href: "/modules/unit-conversions", label: "Konversi satuan" },
      { href: "/modules/locations", label: "Lokasi" },
      { href: "/modules/suppliers", label: "Supplier" },
      { href: "/modules/branches", label: "Cabang" },
      { href: "/modules/inventory-balances", label: "Stok" },
    ],
  },
  {
    id: "operasional",
    title: "Operasional",
    items: [
      { href: "/modules/purchase-orders", label: "Purchase order" },
      { href: "/modules/goods-receipts", label: "Penerimaan barang" },
      { href: "/modules/expenses", label: "Biaya" },
      { href: "/modules/expense-categories", label: "Kategori biaya" },
      { href: "/modules/waste-events", label: "Waste" },
      { href: "/modules/inventory-movements", label: "Mutasi stok" },
      { href: "/modules/inventory-balances", label: "Saldo stok" },
      { href: "/modules/reports-low-stock", label: "Stok menipis" },
    ],
  },
  {
    id: "laporan",
    title: "Laporan & insight",
    items: [
      { href: "/calculator", label: "Kalkulator" },
      { href: "/reports", label: "Laporan" },
      { href: "/modules/reports-product-margin", label: "Margin produk" },
      { href: "/modules/reports-inventory-valuation", label: "Valuasi stok" },
      { href: "/modules/forecasts-runs", label: "Forecast" },
      { href: "/modules/recommendations", label: "Rekomendasi" },
      { href: "/modules/audit-log", label: "Audit log" },
    ],
  },
  {
    id: "traceability",
    title: "Traceability",
    items: [
      { href: "/modules/traceability-batches", label: "Batch" },
      { href: "/modules/traceability-certifications", label: "Sertifikasi" },
      { href: "/modules/traceability-batch-ingredients", label: "Komposisi batch" },
      { href: "/modules/traceability-qr-tokens", label: "QR token" },
    ],
  },
  {
    id: "pengaturan",
    title: "Pengaturan",
    items: [
      { href: "/modules/tenants-me", label: "Profil usaha" },
      { href: "/modules/tenants-members", label: "Anggota" },
      { href: "/modules/memberships", label: "Keanggotaan" },
      { href: "/roles", label: "Izin peran" },
    ],
  },
];

export function isItemActive(href: string, pathname: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function isGroupActive(group: NavGroup, pathname: string): boolean {
  return group.items.some((item) => isItemActive(item.href, pathname));
}
