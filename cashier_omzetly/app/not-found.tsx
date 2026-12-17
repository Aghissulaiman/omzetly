import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#f7f9fc] px-6 py-16">
      <div className="w-full max-w-md text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-600">
          Error 404
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
          Halaman tidak ditemukan
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-500">
          Maaf, halaman yang kamu cari tidak ada atau sudah dipindahkan.
          Periksa kembali alamat URL-nya.
        </p>

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href="/home"
            className="inline-flex h-11 items-center justify-center rounded-lg bg-blue-500 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-600"
          >
            Kembali ke Home
          </Link>
          <Link
            href="/"
            className="inline-flex h-11 items-center justify-center rounded-lg border border-slate-200 bg-white px-5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Ke Halaman Utama
          </Link>
        </div>

        <p className="mt-10 text-xs text-slate-400">Omzetly Kasir</p>
      </div>
    </main>
  );
}
