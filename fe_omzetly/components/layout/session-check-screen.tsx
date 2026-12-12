import { LoaderCircle, ShieldCheck } from "lucide-react";

/**
 * Layar netral saat sesi sedang diperiksa. Komponen ini sengaja tidak memuat
 * sidebar, header, menu, atau data admin apa pun: sebelum sesi terbukti valid,
 * FE tidak boleh mengirim tampilan console admin sama sekali.
 */
export function SessionCheckScreen({
  message = "Memeriksa sesi...",
}: {
  message?: string;
}) {
  return (
    <main
      className="flex min-h-screen flex-1 items-center justify-center bg-slate-50 px-6 py-16 text-slate-900"
      aria-busy="true"
    >
      <div
        role="status"
        aria-live="polite"
        className="flex w-full max-w-xs flex-col items-center text-center"
      >
        <span className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-200 bg-white text-brand-600 shadow-sm">
          <ShieldCheck className="h-6 w-6" strokeWidth={1.8} aria-hidden="true" />
          <LoaderCircle
            className="absolute -bottom-1.5 -right-1.5 h-5 w-5 animate-spin rounded-full bg-slate-50 text-slate-400"
            aria-hidden="true"
          />
        </span>

        <p className="mt-5 text-sm font-semibold tracking-tight text-slate-900">
          Omzetly
        </p>
        <p className="mt-1 text-xs text-slate-500">{message}</p>

        <span className="mt-6 h-1 w-24 overflow-hidden rounded-full bg-slate-200">
          <span className="block h-full w-1/2 animate-pulse rounded-full bg-brand-500" />
        </span>
      </div>
    </main>
  );
}
