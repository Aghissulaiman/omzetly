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

    window.setTimeout(() => {
      showError("Proses terlalu lama. Silakan coba lagi.");
    }, 10000);

    async function waitForSessionFromAuthState(maxMs = 3000): Promise<Session | null> {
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

        const intent = url.searchParams.get("intent") === "register" ? "register" : "login";
        const hashParams = new URLSearchParams(url.hash.replace(/^#/, ""));
        let session: Session | null = null;
        let lastExchangeMessage = "";

        // 1) PKCE code flow (paling umum untuk Google OAuth di Supabase)
        const code = url.searchParams.get("code");
        if (code) {
          const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeError) {
            lastExchangeMessage = exchangeError.message || "";
            const msg = lastExchangeMessage.toLowerCase();
            const maybeAlreadyHandled =
              msg.includes("already") ||
              msg.includes("verifier") ||
              (msg.includes("code") && msg.includes("used"));
            if (!maybeAlreadyHandled) {
              // jangan langsung gagal; coba fallback hash / session existing
              console.warn("[auth/callback] exchangeCodeForSession:", lastExchangeMessage);
            }
          }
          session = data?.session ?? null;
          if (session) {
            // bersihkan ?code=... dari URL agar refresh tidak re-exchange
            url.searchParams.delete("code");
            url.searchParams.delete("state");
            window.history.replaceState(null, "", url.pathname + (url.search === "?" ? "" : url.search));
          }
        }

        // 2) Implicit/hash flow fallback
        if (!session) {
          const hashAccessToken = hashParams.get("access_token");
          const hashRefreshToken = hashParams.get("refresh_token");
          if (hashAccessToken && hashRefreshToken) {
            const { data, error: sessionError } = await supabase.auth.setSession({
              access_token: hashAccessToken,
              refresh_token: hashRefreshToken,
            });
            if (sessionError) throw sessionError;
            session = data.session;
            window.history.replaceState(null, "", url.pathname + url.search);
          }
        }

        // 3) Session yang mungkin sudah tersimpan / muncul via auth state
        if (!session) session = (await supabase.auth.getSession()).data.session;
        if (!session) session = await waitForSessionFromAuthState(5000);

        const accessToken = session?.access_token;
        const email = session?.user?.email?.trim().toLowerCase();
        if (!accessToken || !email) {
          const hint = lastExchangeMessage ? ` (${lastExchangeMessage})` : "";
          showError(`Sesi Google tidak ditemukan. Silakan coba lagi.${hint}`);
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
        if (otpError) throw new Error(otpError.message || "Gagal mengirim kode OTP.");

        finished = true;
        router.replace(`/login?email=${encodeURIComponent(email)}&otp=1` as Parameters<typeof router.replace>[0]);
        window.location.reload();
      } catch (err) {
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
            <h1 className="text-lg font-semibold text-slate-900">Login Google gagal</h1>
            <p className="mt-2 text-sm text-red-600">{error}</p>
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
