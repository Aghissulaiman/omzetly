const rawBackendUrl = process.env.BACKEND_API_URL ?? "http://localhost:3000/api/v1";

export const BACKEND_API_URL = rawBackendUrl.replace(/\/+$/, "");

export const APP_NAME = "Omzetly";

/**
 * Origin resmi aplikasi fe_omzetly. Dipakai untuk semua redirect Supabase agar
 * tidak mengikuti Site URL project yang bisa mengarah ke port lain.
 */
export function siteUrl(path: string): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  const origin =
    configured || (typeof window !== "undefined" ? window.location.origin : "https://admin.omzetly.online");
  return `${origin}${path.startsWith("/") ? path : `/${path}`}`;
}
