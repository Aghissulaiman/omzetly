import type { Metadata } from "next";
import { LandingFooter, LandingHeader } from "@/components/landing";

export const metadata: Metadata = {
  title: "Syarat dan Ketentuan",
};

export default function TermsPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#f7f9fc]">
      <LandingHeader />
      <main className="flex-1 px-5 py-14 sm:px-8">
        <div className="mx-auto w-full max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-blue-600">
            Legal
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Syarat dan Ketentuan
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-500">
            Dokumen ini masih berupa ringkasan sementara. Ketentuan penggunaan
            layanan Omzetly secara lengkap akan diperbarui pada versi
            berikutnya.
          </p>

          <div className="mt-8 space-y-6 text-sm leading-6 text-slate-600">
            <section>
              <h2 className="text-base font-semibold text-slate-900">
                1. Penggunaan layanan
              </h2>
              <p className="mt-2">
                Omzetly membantu pelaku usaha mencatat transaksi, mengelola
                stok, dan memantau performa bisnis. Anda bertanggung jawab atas
                keakuratan data yang dimasukkan ke dalam sistem.
              </p>
            </section>

            <section>
              <h2 className="text-base font-semibold text-slate-900">
                2. Akun dan keamanan
              </h2>
              <p className="mt-2">
                Jaga kerahasiaan kredensial akun Anda. Aktivitas yang terjadi
                melalui akun Anda menjadi tanggung jawab pemilik akun.
              </p>
            </section>

            <section>
              <h2 className="text-base font-semibold text-slate-900">
                3. Perubahan ketentuan
              </h2>
              <p className="mt-2">
                Ketentuan dapat diperbarui sewaktu-waktu. Perubahan penting
                akan diinformasikan melalui aplikasi atau email terdaftar.
              </p>
            </section>
          </div>
        </div>
      </main>
      <LandingFooter />
    </div>
  );
}
