import { ArrowRightIcon, ButtonLink } from "@/components/ui";

export function LandingCta() {
  return (
    <section id="tentang" className="rounded-3xl border border-emerald-200 bg-emerald-50 p-8 text-center sm:p-12 dark:border-emerald-900 dark:bg-emerald-950/30">
      <h2 className="text-3xl font-bold tracking-tight text-zinc-950 dark:text-white">
        Siap bikin usaha lebih tertata?
      </h2>
      <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
        Buat akun Omzetly sekarang dan mulai catat transaksi pertama Anda dalam beberapa menit.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <ButtonLink href="/register" className="gap-2">
          Buat akun gratis
          <ArrowRightIcon className="h-4 w-4" />
        </ButtonLink>
        <ButtonLink href="/login" variant="secondary">
          Masuk
        </ButtonLink>
      </div>
    </section>
  );
}
