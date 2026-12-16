"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Session } from "@supabase/supabase-js";
import { LoaderCircle } from "lucide-react";
import { supabase } from "@/lib/supabase/client";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const startedRef = useRef(false);
  const processedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    let finished = false;

    function showError(message: string) {
      if (finished) return;
      finished = true;
      setLoading(false);
      setError(message);
    }

    const hardTimeout = window.setTimeout(() => {
      showError("Proses terlalu lama. Silakan coba lagi.");
    }, 15000);

    async function waitForSessionFromAuthState(maxMs = 5000): Promise<Session | null> {
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData.session) return sessionData.session;

      return await new Promise<Session | null>((resolve) => {
        let settled = false;
        const {
          data: { subscription },
        } = supabase.auth.onAuthStateChange((_event, session) => {
          if (!session || settled) return;
          settled = true;
          clearTimeout(timer);
          subscription.unsubscribe();
          resolve(session);
        });
        const timer = window.setTimeout(async () => {
          if (settled) return;
          settled = true;
          subscription.unsubscribe();
          const { data: latest } = await supabase.auth.getSession();
          resolve(latest.session ?? null);
        }, maxMs);
      });
    }

    async function run() {
      try {
        if (processedRef.current) return;
        processedRef.current = true;

        const url = new URL(window.location.href);
        const errorParam = url.searchParams.get("error");
        const errorDesc = url.searchParams.get("error_description");
        if (errorParam || errorDesc) {
          const message = decodeURIComponent(
            (errorDesc || errorParam || "Login Google gagal.").replace(/\+/g, " "),
          );
          showError(message);
          return;
        }

        // Intent: query param (legacy) atau sessionStorage (baru, agar redirectTo persis /auth/callback)
        const intentFromQuery = url.searchParams.get("intent");
        let intentFromStore: string | null = null;
        try {
          intentFromStore = sessionStorage.getItem("omzetly_oauth_intent");
          // jangan hapus dulu; hapus setelah berhasil atau saat error final
        } catch {}
        const intent = (intentFromQuery === "register" || intentFromStore === "register") ? "register" : "login";
        const hashParams = new URLSearchParams(url.hash.replace(/^#/, ""));
        let session: Session | null = null;
        let lastExchangeMessage = "";

        // 1) PKCE code flow (?code=...) - utama untuk Google OAuth
        const code = url.searchParams.get("code");
        if (code) {
          console.info("[auth/callback] PKCE code detected, exchanging for session...");
          const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeError) {
            lastExchangeMessage = exchangeError.message || String(exchangeError);
            console.error("[auth/callback] exchangeCodeForSession error:", lastExchangeMessage, exchangeError);
            // Jangan langsung gagal: kadang session sudah tersimpan / code sudah terpakai.
          } else {
            console.info("[auth/callback] exchangeCodeForSession success");
          }
          session = data?.session ?? null;

          // Bersihkan code dari URL agar refresh tidak mencoba exchange ulang.
          url.searchParams.delete("code");
          url.searchParams.delete("state");
          const cleaned = url.pathname + (url.search && url.search !== "?" ? url.search : "") + (url.hash || "");
          window.history.replaceState(null, "", cleaned);
        }

        // 1b) token_hash flow (magic link / OTP email link)
        if (!session) {
          const tokenHash = url.searchParams.get("token_hash") || hashParams.get("token_hash");
          const type = (url.searchParams.get("type") || hashParams.get("type") || "") as
            | "magiclink"
            | "recovery"
            | "invite"
            | "signup"
            | "email_change"
            | "email"
            | "";
          if (tokenHash && type) {
            console.info("[auth/callback] token_hash detected, verifying OTP...");
            const { data, error: verifyError } = await supabase.auth.verifyOtp({
              token_hash: tokenHash,
              type: type as "email",
            });
            if (verifyError) {
              lastExchangeMessage = verifyError.message || String(verifyError);
              console.error("[auth/callback] verifyOtp(token_hash) error:", lastExchangeMessage);
            } else {
              session = data.session ?? null;
            }
            url.searchParams.delete("token_hash");
            url.searchParams.delete("type");
            window.history.replaceState(null, "", url.pathname + (url.search && url.search !== "?" ? url.search : ""));
          }
        }

        // 2) Implicit/hash flow fallback (#access_token=...)
        if (!session) {
          const hashAccessToken = hashParams.get("access_token");
          const hashRefreshToken = hashParams.get("refresh_token");
          if (hashAccessToken && hashRefreshToken) {
            console.info("[auth/callback] hash token detected, setting session...");
            const { data, error: sessionError } = await supabase.auth.setSession({
              access_token: hashAccessToken,
              refresh_token: hashRefreshToken,
            });
            if (sessionError) {
              console.error("[auth/callback] setSession error:", sessionError.message);
              throw sessionError;
            }
            session = data.session;
            window.history.replaceState(null, "", url.pathname + (url.search === "?" ? "" : url.search));
          }
        }

        // 3) Session yang mungkin sudah tersimpan / muncul via auth state
        if (!session) {
          const { data: existing, error: getSessionError } = await supabase.auth.getSession();
          if (getSessionError) console.warn("[auth/callback] getSession error:", getSessionError.message);
          session = existing.session;
        }
        if (!session) session = await waitForSessionFromAuthState(6000);

        const accessToken = session?.access_token;
        const email = session?.user?.email?.trim().toLowerCase();
        if (!accessToken || !email) {
          const hasOauthParams = Boolean(code || hashParams.get("access_token") || url.searchParams.get("token_hash") || hashParams.get("token_hash") || errorParam || errorDesc);
          const detail = lastExchangeMessage ? ` Detail: ${lastExchangeMessage}` : "";
          // Ada flag intent dari tombol OAuth tapi tidak ada code/token => redirect URL Supabase tidak mengembalikan code.
          if (!hasOauthParams && !lastExchangeMessage) {
            const hasPendingOauth = !!intentFromStore;
            try { sessionStorage.removeItem("omzetly_oauth_intent"); } catch {}
            if (hasPendingOauth) {
              const msg =
                "Login Google tidak selesai: Supabase tidak mengembalikan code OAuth ke callback. " +
                "Pastikan di Supabase Dashboard > Authentication > URL Configuration > Redirect URLs ada persis: https://omzetly.online/auth/callback (lalu Save), " +
                "dan Site URL benar. Setelah itu coba login Google lagi.";
              try { sessionStorage.setItem("omzetly_oauth_callback_error", msg); } catch {}
              showError(msg);
              return;
            }
            finished = true;
            window.clearTimeout(hardTimeout);
            router.replace("/login");
            return;
          }
          try { sessionStorage.removeItem("omzetly_oauth_intent"); } catch {}
          const hint =
            !hasOauthParams
              ? " (Tidak ada code/token OAuth di URL. Pastikan di Supabase Auth > URL Configuration > Redirect URLs ada persis: https://omzetly.online/auth/callback lalu Save, kemudian coba lagi.)"
              : " (Kode/token OAuth ada tapi sesi gagal dibuat. Coba login ulang. Pastikan Redirect URL Supabase persis: https://omzetly.online/auth/callback)";
          showError(`Sesi Google tidak ditemukan. Silakan coba lagi.${detail}${hint}`);
          return;
        }

        if (intent === "register") {
          const metadata = (session?.user?.user_metadata ?? {}) as Record<string, unknown>;
          const displayNameFromMetadata = ["display_name", "full_name", "name"]
            .map((key) => metadata[key])
            .find((value): value is string => typeof value === "string" && value.trim().length > 0);
          const displayName = displayNameFromMetadata?.trim() || email.split("@")[0];
          const phone = typeof metadata.phone === "string" ? metadata.phone.trim() : undefined;

          const response = await fetch("/api/auth/oauth/complete", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              supabaseAccessToken: accessToken,
              email,
              displayName,
              phone: phone || undefined,
            }),
          });
          const payload = await response.json().catch(() => ({}));
          if (!response.ok) {
            throw new Error(payload?.error?.message || "Gagal menyiapkan sesi Google.");
          }

          const completed = Boolean(payload?.user?.onboardingCompleted);
          const target = completed
            ? "/login?registered=1"
            : "/register/onboarding?intent=register";

          if (completed) {
            await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
            await supabase.auth.signOut({ scope: "local" });
          }

          try { sessionStorage.removeItem("omzetly_oauth_intent"); } catch {}
          window.clearTimeout(hardTimeout);
          finished = true;
          router.replace(target as Parameters<typeof router.replace>[0]);
          return;
        }

        await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
        await supabase.auth.signOut({ scope: "local" });
        const { error: otpError } = await supabase.auth.signInWithOtp({
          email,
          options: { shouldCreateUser: false },
        });
        if (otpError) {
          console.error("[auth/callback] signInWithOtp error:", otpError.message);
          throw new Error(otpError.message || "Gagal mengirim kode OTP.");
        }

        try { sessionStorage.removeItem("omzetly_oauth_intent"); } catch {}
        window.clearTimeout(hardTimeout);
        finished = true;
        // Gunakan full navigation ke halaman login step OTP (jangan reload halaman callback).
        window.location.replace(`/login?email=${encodeURIComponent(email)}&otp=1`);
      } catch (err) {
        console.error("[auth/callback] fatal:", err);
        window.clearTimeout(hardTimeout);
        showError(err instanceof Error ? err.message : "Gagal memproses Google.");
      }
    }

    void run();
  }, [router]);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#f7f9fc] px-4 py-8">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        {error ? (
          <>
            <h1 className="text-lg font-semibold text-slate-900">Login gagal</h1>
            <p className="mt-2 text-sm text-red-600 break-words">{error}</p>
            <a href="/login" className="mt-6 inline-flex h-10 items-center justify-center rounded-lg bg-blue-500 px-4 text-xs font-semibold text-white hover:bg-blue-600">Kembali ke login</a>
          </>
        ) : (
          <>
            <LoaderCircle className="mx-auto h-8 w-8 animate-spin text-blue-500" />
            <h1 className="mt-4 text-lg font-semibold text-slate-900">Menghubungkan akun Google...</h1>
            <p className="mt-2 text-sm text-slate-500">Mohon tunggu sebentar.</p>
            {!loading && null}
          </>
        )}
      </div>
    </main>
  );
}
