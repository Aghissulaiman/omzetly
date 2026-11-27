const steps = [
  {
    number: "01",
    title: "Daftar workspace",
    description: "Isi nama usaha dan data diri. Cabang utama langsung tersedia.",
  },
  {
    number: "02",
    title: "Isi produk & stok",
    description: "Tambahkan produk, ingredient, lokasi, dan supplier sesuai kebutuhan.",
  },
  {
    number: "03",
    title: "Jual & pantau",
    description: "Catat penjualan, lalu lihat omzet, margin, dan stok dari dashboard.",
  },
] as const;

export function LandingHowItWorks() {
  return (
    <section id="cara-kerja" className="space-y-8 rounded-3xl bg-zinc-900 p-8 text-white sm:p-12 dark:bg-zinc-900">
      <div className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">Cara kerja</p>
        <h2 className="text-3xl font-bold tracking-tight">Tiga langkah mulai pakai</h2>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {steps.map((step) => (
          <div key={step.number} className="space-y-3">
            <span className="text-sm font-bold text-emerald-400">{step.number}</span>
            <h3 className="text-lg font-semibold">{step.title}</h3>
            <p className="text-sm leading-relaxed text-zinc-300">{step.description}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
