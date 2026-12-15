import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let _client: SupabaseClient | null = null;

function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  return { url, anonKey };
}

export function getSupabaseClient(): SupabaseClient {
  if (_client) return _client;

  const { url, anonKey } = getSupabaseEnv();
  if (!url || !anonKey) {
    throw new Error(
      "Konfigurasi Supabase belum diatur. Pastikan NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY tersedia (sumber: env service_omzetly).",
    );
  }

  _client = createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      // Ditangani manual di /auth/callback agar tidak bentrok (double-exchange)
      // dengan exchangeCodeForSession() saat login Google OAuth PKCE.
      detectSessionInUrl: false,
      flowType: "pkce",
    },
  });

  return _client;
}

// Proxy agar pemanggilan `supabase.auth...` tetap bekerja tanpa crash saat import.
export const supabase: SupabaseClient = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    const client = getSupabaseClient() as unknown as Record<string | symbol, unknown>;
    const value = client[prop];
    return typeof value === "function"
      ? (value as (...args: unknown[]) => unknown).bind(client)
      : value;
  },
});
