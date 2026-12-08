import { CheckIcon } from "@/components/ui";

const plans = [
  {
    name: "Tumbuh",
    tagline: "Untuk usaha yang mulai rapi",
    price: "Rp 149rb",
    period: "/bulan",
    features: [
      "Kelola pasokan bahan baku",
      "Fitur kasir",
      "Kelola keuangan",
      "Analisis penjualan",
    ],
    cta: "Mulai Tumbuh",
    highlight: false,
  },
  {
    name: "Bisnis",
    tagline: "Untuk operasional penuh",
    price: "Rp 299rb",
    period: "/bulan",
    features: [
      "Kelola pasokan bahan baku",
      "Kelola penjualan",
      "Kelola laporan keuangan",
      "Fitur kasir",
      "Analisis bahan baku",
      "Analisis penjualan",
      "Analisis keuangan",
      "Asisten AI",
    ],
    cta: "Mulai Bisnis",
    highlight: true,
  },
  {
    name: "Coba",
    tagline: "Rasakan fitur Tumbuh gratis",
    price: "Gratis",
    period: "/30 hari",
    features: [
      "Semua fitur Tumbuh",
      "Tanpa kartu kredit",
      "Bisa upgrade kapan saja",
    ],
    cta: "Coba gratis",
    highlight: false,
  },
];

export function LandingPricing() {
  return (
    <section id="harga" className="scroll-mt-20 py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-brand-600">Harga</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
            Pilih sesuai tahap usaha Anda
          </h2>
          <p className="mt-4 text-base leading-relaxed text-slate-600">
            Mulai dari yang paling dibutuhkan, upgrade saat usaha berkembang.
          </p>
        </div>

        <div className="mt-14 grid gap-8 lg:grid-cols-3">
          {plans.map((plan) => (
            <div
              key={plan.name}
              className={`flex flex-col ${
                plan.highlight ? "lg:-mt-4 lg:mb-4" : ""
              }`}
            >
              <div className="flex items-baseline justify-between">
                <h3 className="text-lg font-semibold text-slate-900">
                  {plan.name}
                </h3>
                {plan.highlight && (
                  <span className="rounded-full bg-brand-600 px-2.5 py-0.5 text-xs font-medium text-white">
                    Populer
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm text-slate-500">{plan.tagline}</p>

              <p className="mt-6 text-3xl font-semibold tracking-tight text-slate-900">
                {plan.price}
                <span className="text-base font-normal text-slate-500">
                  {plan.period}
                </span>
              </p>

              <ul className="mt-8 flex-1 space-y-3 border-t border-slate-200 pt-8">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex gap-2.5 text-sm text-slate-600">
                    <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                    {feature}
                  </li>
                ))}
              </ul>

              <a
                href="/register"
                className={`mt-8 flex h-11 items-center justify-center rounded-xl text-sm font-medium transition-colors ${
                  plan.highlight
                    ? "bg-brand-600 text-white hover:bg-brand-700"
                    : "bg-slate-100 text-slate-900 hover:bg-slate-200"
                }`}
              >
                {plan.cta}
              </a>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}