import type { Metadata } from "next";
import { LandingFooter, LandingHeader } from "@/components/landing";

export const metadata: Metadata = {
  title: "Kebijakan Privasi",
};

export default function PrivacyPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#f7f9fc]">
      <LandingHeader />
      <main className="flex-1 px-5 py-14 sm:px-8">
        <div className="mx-auto w-full max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-blue-600">
            Legal
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Kebijakan Privasi
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-500">
            Dokumen ini masih berupa ringkasan sementara. Kebijakan privasi
            lengkap akan diperbarui pada versi berikutnya.
          </p>

          <div className="mt-8 space-y-6 text-sm leading-6 text-slate-600">
            <section>
              <h2 className="text-base font-semibold text-slate-900">
                1. Data yang dikumpulkan
              </h2>
              <p className="mt-2">
                Kami menyimpan informasi akun, data usaha, dan data operasional
                yang Anda masukkan untuk menjalankan layanan Omzetly.
              </p>
            </section>

            <section>
              <h2 className="text-base font-semibold text-slate-900">
                2. Penggunaan data
              </h2>
              <p className="mt-2">
                Data digunakan untuk menyediakan fitur aplikasi, menampilkan
                laporan bisnis, dan meningkatkan kualitas layanan.
              </p>
            </section>

            <section>
              <h2 className="text-base font-semibold text-slate-900">
                3. Keamanan data
              </h2>
              <p className="mt-2">
                Kami menerapkan langkah pengamanan yang wajar untuk melindungi
                data Anda dari akses yang tidak sah.
              </p>
            </section>
          </div>
        </div>
      </main>
      <LandingFooter />
    </div>
  );
}
