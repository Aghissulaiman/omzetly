"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { readApiErrorMessage } from "@/lib/api/error";
import { supabase } from "@/lib/supabase/client";
import {
  ArrowRight,
  KeyRound,
  LoaderCircle,
  Mail,
  RefreshCw,
} from "lucide-react";
import { AuthStepIndicator } from "./step-indicator";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PENDING_REGISTER_KEY, type PendingRegisterProfile } from "./register-form";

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

function readPendingProfile(email: string): PendingRegisterProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(PENDING_REGISTER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingRegisterProfile;
    if (!parsed?.email || parsed.email.toLowerCase() !== email.toLowerCase()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function VerifyEmailForm() {
  const router = useRouter();
  const params = useSearchParams();

  const email = (params.get("email") ?? "").trim().toLowerCase();

  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(60);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState(
    "Kode OTP 6 digit telah dikirim ke email Anda. Masukkan kode untuk memverifikasi akun.",
  );

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setInfo("");

    if (!email) {
      setError("Email tidak ditemukan. Mulai ulang pendaftaran.");
      return;
    }
    const token = code.trim();
    if (!/^\d{6,8}$/.test(token)) {
      setError("Masukkan kode OTP yang valid (6 digit).");
      return;
    }

    const pending = readPendingProfile(email);
    if (!pending) {
      setError("Data pendaftaran tidak ditemukan di perangkat ini. Silakan ulangi pendaftaran.");
      return;
    }

    try {
      setLoading(true);

      // 1) Verifikasi OTP Supabase (type: signup)
      const { data, error: verifyError } = await supabase.auth.verifyOtp({
        email,
        token,
        type: "signup",
      });

      if (verifyError) {
        throw new Error(toIndonesianAuthError(verifyError.message));
      }

      const accessToken = data.session?.access_token;
      if (!accessToken) {
        throw new Error("Verifikasi berhasil, tetapi sesi Supabase tidak ditemukan. Silakan masuk.");
      }

      // 2) Sinkronkan data user ke database aplikasi + buat sesi aplikasi
      const response = await fetch("/api/auth/register/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...pending,
          supabaseAccessToken: accessToken,
        }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          readApiErrorMessage(payload, "Gagal menyinkronkan akun ke sistem. Silakan coba lagi."),
        );
      }

      sessionStorage.removeItem(PENDING_REGISTER_KEY);
      // Arahkan ke /home (layout akan meneruskan ke onboarding/subscription bila perlu)
      window.location.assign("/home");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verifikasi gagal. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    if (!email || resending || cooldown > 0) return;
    setError("");
    setInfo("");

    try {
      setResending(true);
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email,
      });
      if (resendError) throw new Error(toIndonesianAuthError(resendError.message));

      setCooldown(60);
      setCode("");
      setInfo("Kode OTP baru telah dikirim ke email Anda.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengirim ulang kode OTP.");
    } finally {
      setResending(false);
    }
  }

  async function handleCancel() {
    if (cancelling) return;
    try {
      setCancelling(true);
      sessionStorage.removeItem(PENDING_REGISTER_KEY);
      if (email) {
        await fetch("/api/auth/register/cancel", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        }).catch(() => undefined);
      }
      await supabase.auth.signOut().catch(() => undefined);
    } finally {
      window.location.assign("/login?register=cancelled");
    }
  }

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="space-y-5">
      <AuthStepIndicator step={2} label="Verifikasi email" />

      <form onSubmit={handleVerify} className="space-y-4">
        <div>
          <label htmlFor="verify-email" className="mb-1.5 block text-xs font-medium text-slate-700">
            Email address
          </label>
          <div className="relative">
            <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              id="verify-email"
              type="email"
              readOnly
              value={email}
              placeholder="nama@email.com"
              className="h-11 w-full rounded-lg border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm text-slate-600 outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="verify-code" className="mb-1.5 block text-xs font-medium text-slate-700">
            Kode OTP
          </label>
          <div className="relative">
            <KeyRound size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              id="verify-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={8}
              required
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 8))}
              placeholder="000000"
              className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3 text-center text-sm font-semibold tracking-[0.35em] text-slate-800 outline-none transition placeholder:font-normal placeholder:tracking-[0.35em] placeholder:text-slate-300 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
            />
          </div>
          <p className="mt-1.5 text-[11px] leading-5 text-slate-400">
            Masukkan 6 digit kode yang dikirim ke email Anda. Kode berlaku selama 10 menit.
          </p>
        </div>

        {info && <div className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-2.5 text-xs text-blue-700">{info}</div>}
        {error && (
          <div role="alert" className="rounded-lg border border-red-100 bg-red-50 px-3 py-2.5 text-xs text-red-600">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading || !email}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-500 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <>
              <LoaderCircle size={15} className="animate-spin" />
              Memverifikasi...
            </>
          ) : (
            <>
              Verifikasi email
              <ArrowRight size={14} />
            </>
          )}
        </button>

        <div className="flex items-center justify-between gap-3 text-[11px]">
          <button
            type="button"
            onClick={() => void handleResend()}
            disabled={resending || cooldown > 0 || !email}
            className="flex items-center gap-1.5 font-semibold text-blue-600 transition hover:text-blue-700 disabled:cursor-not-allowed disabled:text-slate-400"
          >
            <RefreshCw size={12} className={resending ? "animate-spin" : undefined} />
            {resending ? "Mengirim..." : cooldown > 0 ? `Kirim ulang (${cooldown}s)` : "Kirim ulang kode"}
          </button>

          <Link href={email ? `/register?email=${encodeURIComponent(email)}` : "/register"} className="font-medium text-slate-400 transition hover:text-slate-700">
            Ubah data
          </Link>
        </div>
      </form>

      <p className="flex items-start gap-2 text-[11px] leading-5 text-slate-400">
        <Mail size={13} className="mt-0.5 shrink-0" />
        Tidak menerima email? Cek folder Spam atau Promotions, lalu coba kirim ulang.
      </p>

      <div className="space-y-3 border-t border-slate-100 pt-4 text-center text-[11px] text-slate-500">
        <p>
          Sudah punya akun?{" "}
          <Link href="/login" className="font-semibold text-blue-600 hover:text-blue-700">
            Masuk
          </Link>
        </p>
        <button
          type="button"
          onClick={() => setCancelOpen(true)}
          disabled={cancelling}
          className="mx-auto block text-slate-400 transition hover:text-rose-600 disabled:opacity-60"
        >
          {cancelling ? "Membatalkan pendaftaran..." : "Batalkan pendaftaran"}
        </button>
      </div>

      <ConfirmDialog
        open={cancelOpen}
        title="Batalkan pendaftaran?"
        description="Akun yang belum diverifikasi akan dihapus dan Anda kembali ke halaman masuk."
        confirmLabel="Ya, batalkan"
        loading={cancelling}
        onConfirm={() => {
          setCancelOpen(false);
          void handleCancel();
        }}
        onCancel={() => setCancelOpen(false)}
      />
    </motion.div>
  );
}
