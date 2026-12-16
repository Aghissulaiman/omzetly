"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, ShieldAlert, ShieldCheck } from "lucide-react";
import { supabase } from "@/lib/supabase/client";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState<string>("");
  const [status, setStatus] = useState("Menghubungkan akun Google...");

  // Guard sekali jalan. React Strict Mode menjalankan effect dua kali, tetapi
  // run pertama tetap lanjut; jangan pernah membatalkan update statusnya.
  const startedRef = useRef(false);
  const processedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    let finished = false;

    function showError(message: string) {
      if (finished) return;
      finished = true;
      setError(message);
    }

    // Safety timeout cukup longgar: exchange token + cek admin + kirim email
    // OTP bisa lambat (terutama saat dev server baru mengompilasi route).
    window.setTimeout(() => {
      showError(
        "Proses login memakan waktu terlalu lama. Periksa koneksi Anda lalu coba lagi.",
      );
    }, 30_000);

    async function waitForEmail(maxMs = 3000): Promise<string | null> {
      const { data } = await supabase.auth.getSession();
      const existing = data.session?.user?.email?.trim().toLowerCase();
      if (existing) return existing;

      return await new Promise<string | null>((resolve) => {
        let settled = false;
        const {
          data: { subscription },
        } = supabase.auth.onAuthStateChange((_event, session) => {
          const email = session?.user?.email?.trim().toLowerCase();
          if (!email || settled) return;
          settled = true;
          window.clearTimeout(timer);
          subscription.unsubscribe();
          resolve(email);
        });
        const timer = window.setTimeout(async () => {
          if (settled) return;
          settled = true;
          subscription.unsubscribe();
          const { data: latest } = await supabase.auth.getSession();
          resolve(latest.session?.user?.email?.trim().toLowerCase() ?? null);
        }, maxMs);
      });
    }

    async function run() {
      try {
        document.cookie = "omzetly_oauth_origin=; Path=/; Max-Age=0; SameSite=Lax";

        const url = new URL(window.location.href);
        const hashParams = new URLSearchParams(url.hash.replace(/^#/, ""));
        const errorParam = url.searchParams.get("error") || hashParams.get("error");
        const errorDesc =
          url.searchParams.get("error_description") || hashParams.get("error_description");
        const code = url.searchParams.get("code");

        if (errorParam || errorDesc) {
          showError(
            decodeURIComponent(
              (errorDesc || errorParam || "Login Google gagal.").replace(/\+/g, " "),
            ),
          );
          return;
        }

        let email: string | null = null;

        if (!email && hashParams.get("access_token") && hashParams.get("refresh_token")) {
          const { data, error: sessionError } = await supabase.auth.setSession({
            access_token: hashParams.get("access_token")!,
            refresh_token: hashParams.get("refresh_token")!,
          });
          if (sessionError) throw sessionError;
          email = data.session?.user?.email?.trim().toLowerCase() ?? null;
          window.history.replaceState(null, "", url.pathname + url.search);
        }

        if (code) {
          console.info("[auth/callback] PKCE code detected, exchanging for session...");
          const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeError) {
            console.error("[auth/callback] exchangeCodeForSession error:", exchangeError.message, exchangeError);
            const msg = exchangeError.message.toLowerCase();
            const maybeAlreadyHandled =
              msg.includes("already") ||
              msg.includes("verifier") ||
              (msg.includes("code") && msg.includes("used"));
            if (!maybeAlreadyHandled) throw exchangeError;
          }
          email =
            data?.session?.user?.email?.trim().toLowerCase() ||
            data?.user?.email?.trim().toLowerCase() ||
            null;
          // bersihkan code dari URL
          url.searchParams.delete("code");
          url.searchParams.delete("state");
          window.history.replaceState(null, "", url.pathname + (url.search && url.search !== "?" ? url.search : "") + (url.hash || ""));
        }

        if (!email) email = await waitForEmail(3000);

        if (!email) {
          const hint = (!code && !hashParams.get("access_token"))
            ? " (Tidak ada code/token OAuth di URL. Pastikan redirect URL Supabase adalah https://admin.omzetly.online/auth/callback)"
            : "";
          showError(`Sesi Google tidak ditemukan. Silakan login ulang.${hint}`);
          return;
        }

        if (processedRef.current) return;
        processedRef.current = true;

        // Cek admin SEBELUM OTP dikirim.
        setStatus("Memeriksa akses admin...");
        let isPlatformAdmin = false;
        try {
          const checkResponse = await fetch("/api/auth/check-email", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email }),
            signal: AbortSignal.timeout(15_000),
          });
          const checkPayload = (await checkResponse.json().catch(() => null)) as
            | { isPlatformAdmin?: boolean; error?: { message?: string } }
            | null;
          if (!checkResponse.ok) {
            throw new Error(
              checkPayload?.error?.message || "Gagal memverifikasi akun admin.",
            );
          }
          isPlatformAdmin = checkPayload?.isPlatformAdmin === true;
        } catch (err) {
          await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
          showError(
            err instanceof Error ? err.message : "Gagal memverifikasi akun admin.",
          );
          return;
        }

        if (!isPlatformAdmin) {
          await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
          showError(
            `Akun ${email} tidak terdaftar sebagai admin platform Omzetly. ` +
              "Gunakan akun admin yang diberikan tim internal.",
          );
          return;
        }

        // Hapus sesi Supabase Google secara lokal (hindari 403 dari server).
        await supabase.auth.signOut({ scope: "local" });

        // Wajib OTP: kirim kode 6 digit ke email admin.
        setStatus("Mengirim kode OTP ke email admin...");
        const { error: otpError } = await supabase.auth.signInWithOtp({
          email,
          options: { shouldCreateUser: true },
        });
        if (otpError) {
          showError(otpError.message || "Gagal mengirim kode OTP.");
          return;
        }

        const target = `/login?email=${encodeURIComponent(email)}&otp=1`;
        finished = true;
        router.replace(target as Parameters<typeof router.replace>[0]);
        window.location.replace(target);
      } catch (err) {
        showError(err instanceof Error ? err.message : "Gagal memproses login Google.");
      }
    }

    // Jangan clear timer saat cleanup: Strict Mode membersihkan effect sekali,
    // tetapi alur async run pertama tetap harus punya pengaman.
    void run();
  }, [router]);

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-slate-950 px-4 py-8">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,#1e3a8a55,transparent_60%)]" />
      <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-slate-900/80 p-8 text-center shadow-2xl backdrop-blur">
        {error ? (
          <>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-500/15 text-red-400">
              <ShieldAlert size={22} />
            </div>
            <h1 className="mt-4 text-lg font-semibold text-white">Login Google gagal</h1>
            <p className="mt-2 text-sm text-red-300">{error}</p>
            <a
              href="/login"
              className="mt-6 inline-flex h-10 items-center justify-center rounded-lg bg-blue-500 px-4 text-xs font-semibold text-white transition hover:bg-blue-600"
            >
              Kembali ke login
            </a>
          </>
        ) : (
          <>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-500/15 text-blue-300">
              <ShieldCheck size={22} />
            </div>
            <LoaderCircle className="mx-auto mt-5 h-7 w-7 animate-spin text-blue-400" />
            <h1 className="mt-4 text-lg font-semibold text-white">{status}</h1>
            <p className="mt-2 text-sm text-slate-400">
              Mohon tunggu, jangan tutup halaman ini.
            </p>
          </>
        )}
      </div>
    </main>
  );
}
