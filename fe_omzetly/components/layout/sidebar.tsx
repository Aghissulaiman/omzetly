import { ButtonLink, LayersIcon, SparklesIcon } from "@/components/ui";

const groups = [
  {
    title: "Utama",
    items: [{ href: "/home", label: "Dashboard" }],
  },
  {
    title: "Penjualan",
    items: [
      { href: "/modules/sales", label: "Penjualan" },
      { href: "/modules/reports-daily", label: "Omzet harian" },
      { href: "/modules/reports-top-products", label: "Produk terlaris" },
    ],
  },
  {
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
    ],
  },
  {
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
    title: "Laporan & insight",
    items: [
      { href: "/modules/reports-product-margin", label: "Margin produk" },
      { href: "/modules/reports-inventory-valuation", label: "Valuasi stok" },
      { href: "/modules/forecasts-runs", label: "Forecast" },
      { href: "/modules/recommendations", label: "Rekomendasi" },
      { href: "/modules/audit-log", label: "Audit log" },
    ],
  },
  {
    title: "Traceability",
    items: [
      { href: "/modules/traceability-batches", label: "Batch" },
      { href: "/modules/traceability-certifications", label: "Sertifikasi" },
      { href: "/modules/traceability-batch-ingredients", label: "Komposisi batch" },
      { href: "/modules/traceability-qr-tokens", label: "QR token" },
    ],
  },
  {
    title: "Pengaturan",
    items: [
      { href: "/modules/tenants-me", label: "Profil usaha" },
      { href: "/modules/tenants-members", label: "Anggota" },
      { href: "/modules/memberships", label: "Keanggotaan" },
    ],
  },
] as const;

export function Sidebar() {
  return (
    <aside className="hidden w-64 shrink-0 flex-col border-r border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950 lg:flex">
      <div className="flex items-center gap-3 px-5 py-6">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white">
          <LayersIcon className="h-5 w-5" />
        </span>
        <div>
          <p className="text-sm font-bold tracking-tight text-zinc-950 dark:text-white">Omzetly</p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Workspace usaha</p>
        </div>
      </div>

      <nav
        className="flex-1 space-y-5 overflow-y-auto px-3 pb-6"
        aria-label="Navigasi aplikasi"
      >
        {groups.map((group) => (
          <div key={group.title}>
            <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
              {group.title}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <ButtonLink
                  key={item.href}
                  href={item.href as never}
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start px-3"
                >
                  {item.label}
                </ButtonLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-zinc-100 px-5 py-4 dark:border-zinc-800">
        <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          <SparklesIcon className="h-4 w-4" />
          Semua modul aktif
        </div>
        <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
          Pilih menu untuk mengelola data usaha Anda.
        </p>
      </div>
    </aside>
  );
}
