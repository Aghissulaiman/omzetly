import { ArrowRightIcon, Badge, ButtonLink, SparklesIcon, TrendUpIcon, WalletIcon } from "@/components/ui";
import { cn } from "@/lib/cn";

export function Hero({ compact = false }: { compact?: boolean }) {
  return (
    <section
      className={cn(
        "relative overflow-hidden rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-sky-50 px-6 py-14 sm:px-12 sm:py-20 dark:border-emerald-900 dark:from-emerald-950/50 dark:via-zinc-950 dark:to-sky-950/30",
        compact ? "max-w-5xl" : "",
      )}
    >
      <div className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full bg-emerald-200/50 blur-3xl dark:bg-emerald-500/10" />
      <div className="pointer-events-none absolute -bottom-24 -left-20 h-72 w-72 rounded-full bg-sky-200/40 blur-3xl dark:bg-sky-500/10" />

      <div className="relative grid gap-10 lg:grid-cols-[1.2fr_1fr] lg:items-center">
        <div className="space-y-6">
          <Badge tone="success" className="w-fit gap-1.5">
            <SparklesIcon className="h-3.5 w-3.5" />
            Khusus usaha kuliner & ritel
          </Badge>

          <h1 className="max-w-2xl text-4xl font-bold leading-tight tracking-tight text-zinc-950 sm:text-5xl dark:text-white">
            Kelola omzet, stok, dan tim dalam {" "}
            <span className="text-emerald-600 dark:text-emerald-400">satu aplikasi.</span>
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-zinc-600 dark:text-zinc-300">
            Omzetly membantu coffee shop, resto, dan toko mencatat penjualan, memantau stok,
            menghitung margin, dan membuat keputusan tanpa spreadsheet berantakan.
          </p>

          <div className="flex flex-wrap gap-3">
            <ButtonLink href="/register" className="gap-2">
              Mulai gratis
              <ArrowRightIcon className="h-4 w-4" />
            </ButtonLink>
            <ButtonLink href="/login" variant="secondary">
              Sudah punya akun? Masuk
            </ButtonLink>
          </div>

          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Tanpa kartu kredit. Langsung dapat workspace dan cabang utama.
          </p>
        </div>

        <div className="relative">
          <div className="rounded-3xl border border-white/70 bg-white/80 p-5 shadow-xl shadow-emerald-900/5 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/80">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">Omzet hari ini</p>
                <p className="mt-1 text-3xl font-bold tracking-tight text-zinc-950 dark:text-white">
                  Rp 2.480.000
                </p>
              </div>
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-200">
                <WalletIcon className="h-5 w-5" />
              </span>
            </div>

            <div className="mt-6 flex h-32 items-end gap-2">
              {[38, 52, 44, 68, 60, 82, 74].map((height, index) => (
                <div key={index} className="flex h-full flex-1 items-end">
                  <div
                    className="w-full rounded-t-lg bg-emerald-500/80"
                    style={{ height: `${height}%` }}
                  />
                </div>
              ))}
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-zinc-100 pt-4 dark:border-zinc-800">
              <div className="rounded-xl bg-zinc-50 p-3 dark:bg-zinc-800">
                <p className="text-xs text-zinc-500 dark:text-zinc-400">Transaksi</p>
                <p className="mt-1 font-semibold text-zinc-900 dark:text-white">86</p>
              </div>
              <div className="rounded-xl bg-zinc-50 p-3 dark:bg-zinc-800">
                <p className="text-xs text-zinc-500 dark:text-zinc-400">Stok menipis</p>
                <p className="mt-1 font-semibold text-amber-600 dark:text-amber-300">4 item</p>
              </div>
            </div>
          </div>

          <div className="absolute -bottom-5 -left-5 hidden items-center gap-2 rounded-xl border border-emerald-200 bg-white px-4 py-3 shadow-lg sm:flex dark:border-emerald-900 dark:bg-zinc-900">
            <TrendUpIcon className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <span className="text-xs font-semibold text-zinc-900 dark:text-white">
              Margin naik 12%
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
