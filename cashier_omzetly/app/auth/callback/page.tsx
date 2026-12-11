"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import { supabase } from "@/lib/supabase/client";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const processedRef = useRef(false);

  useEffect(() => {
    let active = true;
    let finished = false;

    function showError(message: string) {
      if (!active) return;
      finished = true;
      setLoading(false);
      setError(message);
    }

    // Safety timeout 10 detik
    const safetyTimer = window.setTimeout(() => {
      if (!active || finished) return;
      showError("Proses terlalu lama. Silakan coba login lagi.");
    }, 10000);

    async function waitForEmailFromAuthState(maxMs = 3000): Promise<string | null> {
      const { data: sessionData } = await supabase.auth.getSession();
      const existing = sessionData.session?.user?.email?.trim().toLowerCase();
      if (existing) return existing;

      return await new Promise<string | null>((resolve) => {
        let settled = false;
        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
          const email = session?.user?.email?.trim().toLowerCase();
          if (!email || settled) return;
          settled = true;
          clearTimeout(timer);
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
        const url = new URL(window.location.href);
        const errorParam = url.searchParams.get("error");
        const errorDesc = url.searchParams.get("error_description");
        const code = url.searchParams.get("code");

        // 1) Cek error dari URL dulu
        if (errorParam || errorDesc) {
          const message = decodeURIComponent((errorDesc || errorParam || "Login Google gagal.").replace(/\+/g, " "));
          showError(message);
          return;
        }

        let email: string | null = null;

        // 2) Jika ada code, exchange dulu lalu ambil email
        if (code) {
          const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeError) {
            const msg = exchangeError.message.toLowerCase();
            const maybeAlreadyHandled = msg.includes("already") || msg.includes("verifier") || (msg.includes("code") && msg.includes("used"));
            if (!maybeAlreadyHandled) throw exchangeError;
          }
          email =
            data?.session?.user?.email?.trim().toLowerCase() ||
            data?.user?.email?.trim().toLowerCase() ||
            null;
        }

        // 3) Jika email masih kosong, coba getSession / tunggu auth state
        if (!email) {
          email = await waitForEmailFromAuthState(3000);
        }

        if (!email) {
          showError("Sesi Google tidak ditemukan. Silakan login ulang.");
          return;
        }

        // Guard hanya setelah email didapat (jangan blokir exchange)
        if (processedRef.current) return;
        processedRef.current = true;

        // 4) Hapus sesi lokal Supabase (jangan server/global agar tidak 403)
        await supabase.auth.signOut({ scope: "local" });

        // 5) Kirim OTP 6 digit
        const { error: otpError } = await supabase.auth.signInWithOtp({
          email,
          options: { shouldCreateUser: true },
        });
        if (otpError) {
          showError(otpError.message || "Gagal mengirim kode OTP.");
          return;
        }

        // 6) Redirect ke login dengan OTP
        const target = `/login?email=${encodeURIComponent(email)}&otp=1`;
        finished = true;
        router.replace(target as Parameters<typeof router.replace>[0]);
        window.location.replace(target);
      } catch (err) {
        showError(err instanceof Error ? err.message : "Gagal memproses login Google.");
      }
    }

    void run();
    return () => {
      active = false;
      window.clearTimeout(safetyTimer);
    };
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
