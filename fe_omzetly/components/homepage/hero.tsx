import { ArrowRightIcon, Badge, ButtonLink, CheckIcon, SparklesIcon } from "@/components/ui";
import { cn } from "@/lib/cn";

const HIGHLIGHTS = [
  "Gratis 30 hari",
  "Tanpa kartu kredit",
  "Setup 5 menit",
];

export function Hero({ compact = false }: { compact?: boolean }) {
  return (
    <section
      className={cn(
        "relative flex min-h-[calc(100vh-4rem)] items-center overflow-hidden bg-slate-50/60",
        compact ? "max-w-5xl" : "",
      )}
    >
      <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          {/* KIRI — teks & CTA */}
          <div className="text-center lg:text-left">
            <h1 className="mt-5 text-3xl font-bold leading-[1.15] tracking-tight text-slate-950 sm:text-4xl lg:text-5xl">
              Kelola omzet, stok, dan tim{" "}
              <span className="text-brand-600">tanpa spreadsheet.</span>
            </h1>

            <p className="mx-auto mt-4 max-w-lg text-base leading-relaxed text-slate-600 lg:mx-0">
              Catat penjualan, pantau stok, dan lihat margin usaha Anda dalam
              satu dashboard. Fokus jualan, bukan utak-atik angka.
            </p>

            <div className="mt-7 flex flex-col items-center gap-3 sm:flex-row lg:items-start">
              <ButtonLink
                href="/register"
                size="lg"
                className="group w-full gap-2 sm:w-auto"
              >
                Ayo mulai sekarang
                <ArrowRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </ButtonLink>
              <ButtonLink
                href="/login"
                variant="secondary"
                size="lg"
                className="w-full sm:w-auto"
              >
                Lihat demo
              </ButtonLink>
            </div>

            <ul className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm text-slate-500 lg:justify-start">
              {HIGHLIGHTS.map((item) => (
                <li key={item} className="flex items-center gap-1.5">
                  <CheckIcon className="h-4 w-4 text-brand-600" />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          {/* KANAN — visual dashboard */}
          <div className="relative">
            <div className="overflow-hidden rounded-2xl bg-white shadow-2xl shadow-slate-900/10 ring-1 ring-slate-900/5">
              <div className="flex items-center gap-1.5 bg-slate-100/70 px-4 py-2.5">
                <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                <span className="ml-3 text-xs text-slate-400">
                  app.omzetly.com/dashboard
                </span>
              </div>

              <div className="space-y-4 p-5">
                <div>
                  <p className="text-xs text-slate-500">Omzet hari ini</p>
                  <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                    Rp 2.480.000
                  </p>
                  <div className="mt-4 flex h-16 items-end gap-1.5">
                    {[38, 52, 44, 68, 60, 82, 74].map((h, i) => (
                      <div
                        key={i}
                        className="flex-1 rounded-t bg-brand-500/80"
                        style={{ height: `${h}%` }}
                      />
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-xs text-slate-500">Transaksi</p>
                    <p className="mt-1 font-semibold text-slate-900">86</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Margin</p>
                    <p className="mt-1 font-semibold text-emerald-600">+12,4%</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Glow lembut di belakang */}
            <div className="pointer-events-none absolute -right-10 -top-10 -z-10 h-48 w-48 rounded-full bg-brand-200/50 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-10 -left-10 -z-10 h-40 w-40 rounded-full bg-indigo-200/40 blur-3xl" />
          </div>
        </div>
      </div>
    </section>
  );
}