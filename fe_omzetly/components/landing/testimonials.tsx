import { StarIcon } from "@/components/ui";

const testimonials = [
  {
    quote:
      "Sebelumnya stok dan omzet dicatat di tiga spreadsheet berbeda. Sekarang semuanya kelihatan di satu dashboard, dan selisih stok turun drastis.",
    name: "Rani Puspita",
    role: "Owner, Kopi Senja",
    location: "Bandung",
    initials: "RP",
  },
  {
    quote:
      "Tutup kasir malam jadi jauh lebih cepat. Laporan margin per menu otomatis, jadi saya tahu produk mana yang benar-benar cuan.",
    name: "Bagas Pratama",
    role: "Founder, Ayam Bakar Bumi",
    location: "Yogyakarta",
    initials: "BP",
  },
  {
    quote:
      "Tim cabang baru bisa langsung pakai tanpa training panjang. Hak akses dan stok per lokasi sudah rapi sejak hari pertama.",
    name: "Sinta Maharani",
    role: "Operations Lead, Toko Rasa",
    location: "Jakarta",
    initials: "SM",
  },
] as const;

export function LandingTestimonials() {
  return (
    <section
      id="testimoni"
      className="scroll-mt-20 border-y border-slate-200 bg-slate-50/70 py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-brand-600">Testimoni</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
            Cerita dari usaha yang sudah lebih rapi
          </h2>
          <p className="mt-4 text-base leading-relaxed text-slate-600">
            Bukan janji fitur, tapi perubahan kecil yang terasa setiap hari di
            lantai toko dan dapur.
          </p>
        </div>

        <div className="mt-14 grid gap-6 lg:grid-cols-3">
          {testimonials.map((testimonial) => (
            <figure
              key={testimonial.name}
              className="flex flex-col rounded-2xl border border-slate-200 bg-white p-7 transition-shadow duration-200 hover:shadow-md hover:shadow-slate-900/5"
            >
              <div className="flex items-center gap-0.5 text-amber-400">
                {Array.from({ length: 5 }).map((_, index) => (
                  <StarIcon
                    key={index}
                    className="h-4 w-4"
                    fill="currentColor"
                    strokeWidth={0}
                  />
                ))}
              </div>

              <blockquote className="mt-5 flex-1 text-sm leading-relaxed text-slate-700">
                “{testimonial.quote}”
              </blockquote>

              <figcaption className="mt-7 flex items-center gap-3 border-t border-slate-100 pt-5">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-sm font-semibold text-brand-700">
                  {testimonial.initials}
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {testimonial.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {testimonial.role} · {testimonial.location}
                  </p>
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
