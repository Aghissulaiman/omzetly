"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { readApiErrorMessage } from "@/lib/api/error";
import {
  ArrowRight,
  KeyRound,
  LoaderCircle,
  Mail,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { AuthStepIndicator } from "./step-indicator";

export function VerifyEmailForm() {
  const router = useRouter();
  const params = useSearchParams();

  const email = params.get("email") ?? "";
  const initialDevCode = params.get("devCode") ?? "";

  const [code, setCode] = useState(initialDevCode);
  const [devCode, setDevCode] = useState(initialDevCode);
  const [cooldown, setCooldown] = useState(60);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState(
    initialDevCode ? "Mode pengembangan: kode OTP otomatis diisi." : "",
  );

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(
      () => setCooldown((value) => value - 1),
      1000,
    );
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
    if (!/^[0-9]{6}$/.test(code.trim())) {
      setError("Masukkan kode OTP 6 digit.");
      return;
    }

    try {
      setLoading(true);
      const response = await fetch("/api/auth/register/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code: code.trim() }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          readApiErrorMessage(data, "Kode OTP salah atau sudah kedaluwarsa."),
        );
      }

      const onboardingCompleted = Boolean(data?.user?.onboardingCompleted);
      router.replace(
        onboardingCompleted ? "/register/subscription" : "/register/onboarding",
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Verifikasi gagal. Silakan coba lagi.",
      );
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
      const response = await fetch("/api/auth/register/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          readApiErrorMessage(data, "Gagal mengirim ulang kode OTP."),
        );
      }

      if (data.devCode) {
        setDevCode(data.devCode);
        setCode(data.devCode);
      }
      setCooldown(Number(data.resendAfterSeconds) || 60);
      setInfo(
        data.devCode
          ? "Kode OTP baru dibuat (mode pengembangan)."
          : "Kode OTP baru telah dikirim ke email Anda.",
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal mengirim ulang kode OTP.",
      );
    } finally {
      setResending(false);
    }
  }

  async function handleCancel() {
    if (cancelling) return;

    const confirmed = window.confirm(
      "Batalkan pendaftaran? Akun yang belum diverifikasi akan dihapus.",
    );
    if (!confirmed) return;

    try {
      setCancelling(true);
      if (email) {
        await fetch("/api/auth/register/cancel", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });
      }
    } catch {
      // Abaikan: pengguna tetap diarahkan keluar dari alur pendaftaran.
    } finally {
      window.location.assign("/login?register=cancelled");
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-5"
    >
      <AuthStepIndicator step={2} label="Verifikasi email" />

      <form onSubmit={handleVerify} className="space-y-4">
        <div>
          <label
            htmlFor="verify-email"
            className="mb-1.5 block text-xs font-medium text-slate-700"
          >
            Email address
          </label>
          <div className="relative">
            <Mail
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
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
          <label
            htmlFor="verify-code"
            className="mb-1.5 block text-xs font-medium text-slate-700"
          >
            Kode OTP
          </label>
          <div className="relative">
            <KeyRound
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              id="verify-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
              value={code}
              onChange={(event) =>
                setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              placeholder="000000"
              className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3 text-center text-sm font-semibold tracking-[0.35em] text-slate-800 outline-none transition placeholder:font-normal placeholder:tracking-[0.35em] placeholder:text-slate-300 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
            />
          </div>
          <p className="mt-1.5 text-[11px] leading-5 text-slate-400">
            Masukkan 6 digit kode yang dikirim ke email Anda. Kode berlaku
            selama 10 menit.
          </p>
        </div>

        {devCode && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-100 bg-amber-50 px-3 py-2.5 text-xs text-amber-700">
            <ShieldCheck size={15} className="mt-0.5 shrink-0" />
            <span>
              Mode pengembangan: kode OTP Anda{" "}
              <span className="font-semibold tracking-[0.2em]">{devCode}</span>
            </span>
          </div>
        )}

        {info && (
          <div className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-2.5 text-xs text-blue-700">
            {info}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-100 bg-red-50 px-3 py-2.5 text-xs text-red-600"
          >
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
            <RefreshCw
              size={12}
              className={resending ? "animate-spin" : undefined}
            />
            {resending
              ? "Mengirim..."
              : cooldown > 0
                ? `Kirim ulang (${cooldown}s)`
                : "Kirim ulang kode"}
          </button>

          <Link
            href={
              email
                ? `/register?email=${encodeURIComponent(email)}`
                : "/register"
            }
            className="font-medium text-slate-400 transition hover:text-slate-700"
          >
            Ubah data
          </Link>
        </div>
      </form>

      <p className="flex items-start gap-2 text-[11px] leading-5 text-slate-400">
        <Mail size={13} className="mt-0.5 shrink-0" />
        Tidak menerima email? Cek folder Spam atau Promotions, lalu coba kirim
        ulang.
      </p>

      <div className="space-y-3 border-t border-slate-100 pt-4 text-center text-[11px] text-slate-500">
        <p>
          Sudah punya akun?{" "}
          <Link
            href="/login"
            className="font-semibold text-blue-600 hover:text-blue-700"
          >
            Masuk
          </Link>
        </p>
        <button
          type="button"
          onClick={() => void handleCancel()}
          disabled={cancelling}
          className="mx-auto block text-slate-400 transition hover:text-rose-600 disabled:opacity-60"
        >
          {cancelling ? "Membatalkan pendaftaran..." : "Batalkan pendaftaran"}
        </button>
      </div>
    </motion.div>
  );
}
