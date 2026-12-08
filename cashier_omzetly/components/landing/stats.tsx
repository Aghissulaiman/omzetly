const stats = [
  { value: "1.200+", label: "Usaha aktif" },
  { value: "2,4 jt", label: "Transaksi tercatat" },
  { value: "3x", label: "Lebih cepat tutup buku" },
  { value: "24/7", label: "Dukungan tim" },
] as const;

export function LandingStats() {
  return (
    <section className="border-y border-slate-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-8">
        <p className="text-center text-sm text-slate-500">
          Dipercaya pelaku usaha F&amp;B dan ritel di seluruh Indonesia
        </p>

        <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-slate-200 md:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="bg-white px-6 py-8 text-center">
              <dt className="sr-only">{stat.label}</dt>
              <dd>
                <span className="block text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
                  {stat.value}
                </span>
                <span className="mt-2 block text-sm text-slate-500">
                  {stat.label}
                </span>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
