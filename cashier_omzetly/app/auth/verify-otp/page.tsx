"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { LoaderCircle, Mail, KeyRound, RefreshCw, ArrowRight } from "lucide-react";
import { supabase } from "@/lib/supabase/client";

type PendingGoogleAuth = { email: string; displayName: string; phone: string };
const PENDING_GOOGLE_AUTH_KEY = "omzetly_pending_google_auth";

function toIndonesianAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("token has expired") || m.includes("otp has expired") || m.includes("expired")) {
    return "Kode OTP sudah kedaluwarsa. Silakan minta kode baru.";
  }
  if (m.includes("invalid") && (m.includes("otp") || m.includes("token"))) {
    return "Kode OTP salah. Periksa kembali kode yang Anda masukkan.";
  }
  if (m.includes("too many requests") || m.includes("rate limit")) {
    return "Terlalu banyak percobaan. Silakan tunggu beberapa saat lalu coba lagi.";
  }
  return message || "Terjadi kesalahan. Silakan coba lagi.";
}

function readPending(email: string): PendingGoogleAuth | null {
  try {
    const raw = sessionStorage.getItem(PENDING_GOOGLE_AUTH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingGoogleAuth;
    if (!parsed?.email || parsed.email.toLowerCase() !== email.toLowerCase()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function GoogleOtpVerifyInner() {
  const params = useSearchParams();
  const email = (params.get("email") ?? "").trim().toLowerCase();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(60);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("Kode OTP 6 digit telah dikirim ke email Anda. Masukkan kode untuk melanjutkan.");

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((v) => v - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function handleVerify(e: FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");
    const token = code.trim();
    if (!/^\d{6,8}$/.test(token)) {
      setError("Masukkan kode OTP yang valid (6 digit).");
      return;
    }
    const pending = readPending(email);
    if (!pending) {
      setError("Data login Google tidak ditemukan. Silakan ulangi login dengan Google.");
      return;
    }
    try {
      setLoading(true);
      const { data, error: verifyError } = await supabase.auth.verifyOtp({
        email,
        token,
        type: "email",
      });
      if (verifyError) throw new Error(toIndonesianAuthError(verifyError.message));
      const accessToken = data.session?.access_token;
      if (!accessToken) throw new Error("Sesi verifikasi tidak ditemukan. Silakan coba lagi.");

      const res = await fetch("/api/auth/oauth/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supabaseAccessToken: accessToken,
          email: pending.email,
          displayName: pending.displayName,
          phone: pending.phone,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(payload?.error?.message || "Gagal menyinkronkan akun ke sistem.");
      }

      sessionStorage.removeItem(PENDING_GOOGLE_AUTH_KEY);
      const onboardingCompleted = Boolean(payload?.user?.onboardingCompleted);
      window.location.assign(onboardingCompleted ? "/home" : "/register/onboarding");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verifikasi OTP gagal.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    if (resending || cooldown > 0) return;
    setError("");
    setInfo("");
    try {
      setResending(true);
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: false },
      });
      if (otpError) throw new Error(toIndonesianAuthError(otpError.message));
      setCooldown(60);
      setCode("");
      setInfo("Kode OTP baru telah dikirim ke email Anda.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengirim ulang kode OTP.");
    } finally {
      setResending(false);
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#f7f9fc] px-4 py-8">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-xl font-bold text-slate-900">Verifikasi kode OTP</h1>
        <p className="mt-2 text-sm text-slate-500">
          Kami mengirim kode 6 digit ke <span className="font-semibold text-slate-700">{email || "-"}</span>.
          Masukkan kode untuk melanjutkan.
        </p>

        <form onSubmit={handleVerify} className="mt-6 space-y-4">
          <div>
            <label htmlFor="otp" className="mb-1.5 block text-xs font-medium text-slate-700">Kode OTP</label>
            <div className="relative">
              <KeyRound size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                id="otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={8}
                required
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 8))}
                placeholder="000000"
                className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3 text-center text-sm font-semibold tracking-[0.35em] text-slate-800 outline-none transition placeholder:font-normal placeholder:tracking-[0.35em] placeholder:text-slate-300 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          {info && <div className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-2.5 text-xs text-blue-700">{info}</div>}
          {error && <div role="alert" className="rounded-lg border border-red-100 bg-red-50 px-3 py-2.5 text-xs text-red-600">{error}</div>}

          <button
            type="submit"
            disabled={loading || !email}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-500 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? (<><LoaderCircle size={15} className="animate-spin" />Memverifikasi...</>) : (<>Verifikasi & Lanjutkan<ArrowRight size={14} /></>)}
          </button>

          <div className="flex flex-wrap items-center justify-between gap-3 text-[11px]">
            <button
              type="button"
              onClick={() => void handleResend()}
              disabled={resending || cooldown > 0 || !email}
              className="flex items-center gap-1.5 font-semibold text-blue-600 transition hover:text-blue-700 disabled:cursor-not-allowed disabled:text-slate-400"
            >
              <RefreshCw size={12} className={resending ? "animate-spin" : undefined} />
              {resending ? "Mengirim..." : cooldown > 0 ? `Kirim ulang (${cooldown}s)` : "Kirim ulang kode"}
            </button>
            <a href="/login" className="font-medium text-slate-500 hover:text-slate-700">Kembali ke login</a>
          </div>
        </form>

        <p className="mt-5 flex items-start gap-2 text-[11px] leading-5 text-slate-400">
          <Mail size={13} className="mt-0.5 shrink-0" />
          Cek folder Spam/Promotions jika kode belum masuk.
        </p>
      </div>
    </main>
  );
}

export default function GoogleOtpVerifyPage() {
  return (
    <Suspense fallback={<main className="flex min-h-dvh items-center justify-center bg-[#f7f9fc] px-4 py-8"><div className="text-sm text-slate-500">Memuat...</div></main>}>
      <GoogleOtpVerifyInner />
    </Suspense>
  );
}
