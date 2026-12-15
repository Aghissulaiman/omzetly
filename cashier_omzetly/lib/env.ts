const rawBackendUrl = process.env.BACKEND_API_URL ?? "http://localhost:3000/api/v1";

export const BACKEND_API_URL = rawBackendUrl.replace(/\/+$/, "");

/** Base URL tanpa prefix /api/v1, untuk endpoint publik seperti /public/testimonials. */
export const BACKEND_ORIGIN = BACKEND_API_URL.replace(/\/api\/v\d+$/, "");

export const APP_NAME = "Omzetly Kasir";

/**
 * Origin resmi aplikasi kasir. Dipakai untuk semua redirect Supabase agar
 * tidak mengikuti Site URL project yang bisa mengarah ke port lain.
 */
export function cashierUrl(path: string): string {
  const configured = process.env.NEXT_PUBLIC_CASHIER_URL?.trim().replace(/\/+$/, "");
  const origin =
    configured || (typeof window !== "undefined" ? window.location.origin : "http://169.58.72.153:3032");
  return `${origin}${path.startsWith("/") ? path : `/${path}`}`;
}
