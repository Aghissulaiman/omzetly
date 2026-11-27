import {
  AlertTriangleIcon,
  LayersIcon,
  PackageIcon,
  ReceiptIcon,
  ShieldCheckIcon,
  TrendUpIcon,
} from "@/components/ui";

const features = [
  {
    title: "Kasir lebih cepat",
    description: "Buat transaksi, pilih produk, dan pantau pembayaran dalam satu alur.",
    icon: ReceiptIcon,
  },
  {
    title: "Stok selalu akurat",
    description: "Mutasi stok tercatat otomatis dari penjualan, pembelian, dan waste.",
    icon: PackageIcon,
  },
  {
    title: "Margin jelas",
    description: "Resep dan biaya bahan dihitung otomatis supaya harga jual tetap sehat.",
    icon: TrendUpIcon,
  },
  {
    title: "Peringatan stok",
    description: "Terima sinyal lebih awal saat ingredient menyentuh reorder point.",
    icon: AlertTriangleIcon,
  },
  {
    title: "Multi cabang & tim",
    description: "Atur cabang, hak akses, dan tenant tanpa sistem terpisah.",
    icon: LayersIcon,
  },
  {
    title: "Traceability QR",
    description: "Lacak batch dan sertifikasi produk sampai ke konsumen.",
    icon: ShieldCheckIcon,
  },
] as const;

export function LandingFeatures() {
  return (
    <section id="fitur" className="space-y-8 py-16">
      <div className="max-w-2xl space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
          Fitur utama
        </p>
        <h2 className="text-3xl font-bold tracking-tight text-zinc-950 dark:text-white">
          Semua yang dibutuhkan untuk jalan usaha harian
        </h2>
        <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
          Dirancang untuk usaha F&B dan ritel yang ingin rapi tanpa harus membeli banyak tools.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {features.map((feature) => {
          const Icon = feature.icon;
          return (
            <div
              key={feature.title}
              className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                <Icon className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-base font-semibold text-zinc-950 dark:text-white">
                {feature.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">
                {feature.description}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
