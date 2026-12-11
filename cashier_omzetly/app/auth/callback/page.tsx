"use client";

import { useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { supabase } from "@/lib/supabase/client";

export default function AuthCallbackPage() {
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    function fail(message: string, redirectToLogin = false) {
      if (!active) return;
      setError(message);
      if (redirectToLogin) {
        setTimeout(() => {
          window.location.assign("/login");
        }, 1800);
      }
    }

    async function waitForSession(timeoutMs = 6000) {
      const { data } = await supabase.auth.getSession();
      if (data.session) return data.session;

      return await new Promise<import("@supabase/supabase-js").Session | null>((resolve) => {
        let settled = false;
        const timer = setTimeout(async () => {
          if (settled) return;
          settled = true;
          subscription.unsubscribe();
          const { data: latest } = await supabase.auth.getSession();
          resolve(latest.session ?? null);
        }, timeoutMs);

        const {
          data: { subscription },
        } = supabase.auth.onAuthStateChange((_event, session) => {
          if (!session || settled) return;
          settled = true;
          clearTimeout(timer);
          subscription.unsubscribe();
          resolve(session);
        });
      });
    }

    async function run() {
      try {
        // Baca URL dulu sebelum akses supabase client
        const href = window.location.href;
        const url = new URL(href);
        const errorParam = url.searchParams.get("error");
        const errorDesc = url.searchParams.get("error_description");
        const code = url.searchParams.get("code");

        // 1) Cek error dulu
        if (errorParam || errorDesc) {
          const message = decodeURIComponent((errorDesc || errorParam || "Login Google gagal.").replace(/\+/g, " "));
          fail(message, true);
          return;
        }

        // 2) Jika ada code, exchange eksplisit sebelum getSession/getUser
        if (code) {
          const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeError) {
            // Jika detectSessionInUrl sudah memproses code lebih dulu, lanjut cek session.
            const msg = exchangeError.message.toLowerCase();
            const maybeAlreadyHandled =
              msg.includes("already") ||
              msg.includes("verifier") ||
              msg.includes("code") && msg.includes("used");
            if (!maybeAlreadyHandled) {
              throw exchangeError;
            }
          }
        }

        // 3) Tunggu sesi tersedia (getSession dulu, lalu onAuthStateChange)
        const session = await waitForSession();
        if (!session) {
          // Diagnostik lebih jelas
          if (!code && !window.location.hash.includes("access_token")) {
            throw new Error(
              "Sesi Google tidak ditemukan (kode callback tidak ada). Pastikan login dan callback memakai origin yang sama persis dengan Redirect URL Supabase (contoh: http://localhost:3001).",
            );
          }
          throw new Error(
            "Sesi Google tidak ditemukan. Coba login ulang. Jika masih gagal, pastikan login dimulai dari origin yang sama dengan callback (masalah PKCE code verifier).",
          );
        }

        const user = session.user;
        const email = user?.email?.trim().toLowerCase();
        if (!email) {
          throw new Error("Email akun Google tidak ditemukan. Silakan coba lagi.");
        }

        const displayName =
          (user.user_metadata?.full_name as string | undefined) ||
          (user.user_metadata?.name as string | undefined) ||
          email.split("@")[0] ||
          "Pengguna";
        const phone = (user.user_metadata?.phone as string | undefined) || "";

        const res = await fetch("/api/auth/oauth/complete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            supabaseAccessToken: session.access_token,
            email,
            displayName,
            phone,
          }),
        });
        const payload = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(payload?.error?.message || "Gagal menyinkronkan akun Google ke sistem.");
        }

        if (active) window.location.assign("/home");
      } catch (err) {
        fail(err instanceof Error ? err.message : "Gagal masuk dengan Google. Silakan coba lagi.");
      }
    }

    void run();
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#f7f9fc] px-4 py-8">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        {error ? (
          <>
            <h1 className="text-lg font-semibold text-slate-900">Login Google gagal</h1>
            <p className="mt-2 text-sm text-red-600">{error}</p>
            <a
              href="/login"
              className="mt-6 inline-flex h-10 items-center justify-center rounded-lg bg-blue-500 px-4 text-xs font-semibold text-white hover:bg-blue-600"
            >
              Kembali ke login
            </a>
          </>
        ) : (
          <>
            <LoaderCircle className="mx-auto h-8 w-8 animate-spin text-blue-500" />
            <h1 className="mt-4 text-lg font-semibold text-slate-900">Menghubungkan akun Google...</h1>
            <p className="mt-2 text-sm text-slate-500">Mohon tunggu sebentar.</p>
          </>
        )}
      </div>
    </main>
  );
}
