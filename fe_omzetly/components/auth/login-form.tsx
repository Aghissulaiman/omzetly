"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/lib/supabase/client";
import { readApiErrorMessage } from "@/lib/api/error";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  Mail,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

type Step = "credentials" | "otp";

function toIndonesianAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "Email atau password salah.";
  if (m.includes("user not found") || m.includes("signups not allowed for otp")) {
    return "Email tidak terdaftar.";
  }
  if (m.includes("too many requests") || m.includes("rate limit")) {
    return "Terlalu banyak percobaan. Silakan tunggu beberapa saat lalu coba lagi.";
  }
  if (m.includes("token has expired") || m.includes("otp has expired") || m.includes("expired")) {
    return "Kode OTP sudah kedaluwarsa. Silakan minta kode baru.";
  }
  if (m.includes("invalid") && (m.includes("otp") || m.includes("token"))) {
    return "Kode OTP salah. Periksa kembali kode yang Anda masukkan.";
  }
  if (m.includes("email not confirmed")) {
    return "Email belum terverifikasi. Silakan verifikasi dengan kode OTP.";
  }
  return message || "Terjadi kesalahan. Silakan coba lagi.";
}

function safeNextPath(): string | null {
  if (typeof window === "undefined") return null;
  const next = new URLSearchParams(window.location.search).get("next");
  if (!next || !next.startsWith("/") || next.startsWith("//")) return null;
  if (next === "/login" || next.startsWith("/login?") || next.startsWith("/login/")) return null;
  return next;
}

export function LoginForm() {
  const [step, setStep] = useState<Step>("credentials");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [otpExpiresIn, setOtpExpiresIn] = useState(0);
  const [loading, setLoading] = useState(false);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const otpRef = useRef<HTMLInputElement>(null);
  const sendOtpGuardRef = useRef(false);

  useEffect(() => {
    let active = true;
    void fetch("/api/auth/session", { cache: "no-store", credentials: "include" })
      .then((res) => res.json().catch(() => null))
      .then((data) => {
        if (!active) return;
        if (data?.authenticated) window.location.assign(safeNextPath() ?? "/home");
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const sp = new URLSearchParams(window.location.search);
      const qEmail = sp.get("email");
      const otpMode = sp.get("otp");
      if (qEmail) setEmail(qEmail.trim().toLowerCase());

      if (otpMode === "1" && qEmail) {
        // Dari callback Google OAuth: OTP sudah dikirim, tampilkan input OTP saja.
        setStep("otp");
        setCooldown(60);
        setOtpExpiresIn(5 * 60);
        setNotice(
          "Kode OTP 6 digit telah dikirim ke email Anda. Masukkan kode untuk melanjutkan.",
        );
        window.setTimeout(() => otpRef.current?.focus(), 50);
        return;
      }

      if (sp.get("error") === "not_admin") {
        setError(
          qEmail
            ? `Akun ${qEmail} tidak terdaftar sebagai admin platform Omzetly. Gunakan akun admin yang diberikan tim internal.`
            : "Akun tersebut tidak terdaftar sebagai admin platform Omzetly. Gunakan akun admin yang diberikan tim internal.",
        );
        return;
      }

      if (sp.get("reset") === "success") {
        setNotice("Password berhasil diubah. Silakan masuk dengan password baru.");
      } else if (sp.get("expired") === "1") {
        setNotice("Sesi Anda berakhir. Silakan masuk kembali.");
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  useEffect(() => {
    if (otpExpiresIn <= 0) return;
    const timer = window.setTimeout(() => setOtpExpiresIn((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [otpExpiresIn]);

  async function sendOtp(targetEmail: string) {
    const { error: otpError } = await supabase.auth.signInWithOtp({
      email: targetEmail,
      options: { shouldCreateUser: true },
    });
    if (otpError) throw new Error(toIndonesianAuthError(otpError.message));
  }

  async function handleContinue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      setError("Email dan password wajib diisi.");
      return;
    }
    if (sendOtpGuardRef.current || isSendingOtp) return;

    sendOtpGuardRef.current = true;
    try {
      setLoading(true);
      setIsSendingOtp(true);

      // 1) Validasi kredensial admin ke backend (tanpa menerbitkan token).
      const response = await fetch("/api/auth/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: normalizedEmail, password }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          readApiErrorMessage(
            payload,
            "Email atau password salah, atau akun ini bukan admin platform.",
          ),
        );
      }

      // 2) Kirim OTP 6 digit ke email admin.
      await sendOtp(normalizedEmail);

      setEmail(normalizedEmail);
      setOtp("");
      setCooldown(60);
      setOtpExpiresIn(5 * 60);
      setStep("otp");
      setNotice("Kode OTP 6 digit telah dikirim ke email Anda.");
      window.setTimeout(() => otpRef.current?.focus(), 50);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan. Silakan coba lagi.");
    } finally {
      setLoading(false);
      setIsSendingOtp(false);
      sendOtpGuardRef.current = false;
    }
  }

  async function handleVerifyOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");

    const normalizedEmail = email.trim().toLowerCase();
    const otpCode = otp.trim();
    if (!/^\d{6,8}$/.test(otpCode)) {
      setError("Masukkan kode OTP 6 digit yang valid.");
      return;
    }

    try {
      setLoading(true);

      const { data, error: verifyError } = await supabase.auth.verifyOtp({
        email: normalizedEmail,
        token: otpCode,
        type: "email",
      });
      if (verifyError) throw new Error(toIndonesianAuthError(verifyError.message));

      const accessToken = data.session?.access_token;
      if (!accessToken) {
        throw new Error("Sesi verifikasi tidak ditemukan. Silakan coba lagi.");
      }

      // Tukar sesi Supabase menjadi sesi admin platform (cookie httpOnly).
      const response = await fetch("/api/auth/oauth/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ supabaseAccessToken: accessToken }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        await supabase.auth.signOut().catch(() => undefined);
        throw new Error(
          readApiErrorMessage(payload, "Gagal membuat sesi admin. Silakan coba lagi."),
        );
      }

      window.location.assign(safeNextPath() ?? "/home");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResendOtp() {
    if (isSendingOtp || cooldown > 0) return;
    setError("");
    setNotice("");
    try {
      setIsSendingOtp(true);
      await sendOtp(email.trim().toLowerCase());
      setCooldown(60);
      setOtpExpiresIn(5 * 60);
      setOtp("");
      setNotice("Kode OTP baru telah dikirim ke email Anda.");
      otpRef.current?.focus();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengirim ulang kode OTP.");
    } finally {
      setIsSendingOtp(false);
    }
  }

  async function handleGoogleLogin() {
    setError("");
    setNotice("");
    try {
      setGoogleLoading(true);
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
          queryParams: { prompt: "select_account" },
        },
      });
      if (oauthError) throw new Error(toIndonesianAuthError(oauthError.message));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memulai login Google.");
      setGoogleLoading(false);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-5"
    >
      <AnimatePresence mode="wait">
        {step === "credentials" ? (
          <motion.form
            key="credentials"
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -8 }}
            onSubmit={handleContinue}
            className="space-y-4"
          >
            <div>
              <label htmlFor="login-email" className="mb-1.5 block text-xs font-medium text-slate-700">
                Email admin
              </label>
              <div className="relative">
                <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="nama@omzetly.com"
                  className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="login-password" className="block text-xs font-medium text-slate-700">
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  className="text-[10px] font-medium text-indigo-600 hover:text-indigo-700"
                >
                  Lupa password?
                </Link>
              </div>
              <div className="relative">
                <LockKeyhole
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Masukkan password"
                  className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-11 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {notice && <Notice>{notice}</Notice>}
            {error && <ErrorBox>{error}</ErrorBox>}

            <button
              type="submit"
              disabled={loading}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <LoaderCircle size={15} className="animate-spin" />
                  Memvalidasi...
                </>
              ) : (
                <>
                  Lanjutkan
                  <ArrowRight size={14} />
                </>
              )}
            </button>

            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-100" />
              <span className="text-[10px] text-slate-400">atau</span>
              <div className="h-px flex-1 bg-slate-100" />
            </div>

            <button
              type="button"
              onClick={() => void handleGoogleLogin()}
              disabled={googleLoading || loading}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {googleLoading ? <LoaderCircle size={15} className="animate-spin" /> : <GoogleIcon />}
              {googleLoading ? "Menghubungkan..." : "Lanjutkan dengan Google"}
            </button>

            <p className="rounded-lg border border-amber-100 bg-amber-50 px-3 py-2 text-center text-[10px] leading-4 text-amber-700">
              Area terbatas. Semua percobaan masuk dicatat pada audit log platform.
            </p>
          </motion.form>
        ) : (
          <motion.form
            key="otp"
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 8 }}
            onSubmit={handleVerifyOtp}
            className="space-y-4"
          >
            <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-3">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-600">
                  <ShieldCheck size={16} />
                </div>
                <div>
                  <p className="text-xs font-semibold text-indigo-950">Verifikasi OTP Admin</p>
                  <p className="mt-0.5 text-[11px] leading-5 text-indigo-800">
                    Kode 6 digit dikirim ke <span className="font-semibold">{email}</span>.
                    Masukkan kode untuk membuka console admin.
                  </p>
                </div>
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="login-otp" className="block text-xs font-medium text-slate-700">
                  Kode OTP (6 digit)
                </label>
                <span
                  className={`text-[10px] font-medium ${
                    otpExpiresIn > 0 ? "text-slate-500" : "text-amber-600"
                  }`}
                >
                  Berlaku:{" "}
                  {String(Math.floor(Math.max(0, otpExpiresIn) / 60)).padStart(2, "0")}:
                  {String(Math.max(0, otpExpiresIn) % 60).padStart(2, "0")}
                </span>
              </div>
              <div className="relative">
                <KeyRound
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  ref={otpRef}
                  id="login-otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={8}
                  required
                  value={otp}
                  onChange={(event) =>
                    setOtp(event.target.value.replace(/\D/g, "").slice(0, 8))
                  }
                  placeholder="000000"
                  className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3 text-center text-sm font-semibold tracking-[0.35em] text-slate-800 outline-none transition placeholder:font-normal placeholder:tracking-[0.35em] placeholder:text-slate-300 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                />
              </div>
              {otpExpiresIn === 0 && step === "otp" && (
                <p className="mt-1.5 text-[10px] text-amber-600">
                  Kode mungkin sudah kedaluwarsa. Anda masih bisa mencoba verifikasi, atau kirim
                  ulang kode.
                </p>
              )}
            </div>

            {notice && <Notice>{notice}</Notice>}
            {error && <ErrorBox>{error}</ErrorBox>}

            <button
              type="submit"
              disabled={loading}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <LoaderCircle size={15} className="animate-spin" />
                  Memverifikasi...
                </>
              ) : (
                <>
                  Verifikasi &amp; Masuk
                  <ArrowRight size={14} />
                </>
              )}
            </button>

            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setStep("credentials");
                  setOtp("");
                  setError("");
                  setNotice("");
                  sendOtpGuardRef.current = false;
                }}
                className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 hover:text-slate-700"
              >
                <ArrowLeft size={13} />
                Kembali
              </button>
              <button
                type="button"
                onClick={() => void handleResendOtp()}
                disabled={isSendingOtp || cooldown > 0}
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-indigo-600 hover:text-indigo-700 disabled:cursor-not-allowed disabled:text-slate-400"
              >
                <RefreshCw size={13} className={isSendingOtp ? "animate-spin" : ""} />
                {cooldown > 0
                  ? `Kirim ulang (${cooldown}d)`
                  : isSendingOtp
                    ? "Mengirim..."
                    : "Kirim ulang kode"}
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="status"
      className="rounded-lg border border-emerald-100 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-700"
    >
      {children}
    </div>
  );
}

function ErrorBox({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-600"
    >
      <AlertTriangle size={14} className="mt-0.5 shrink-0" />
      <span className="leading-5">{children}</span>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.94-2.91l-3.88-3c-1.08.72-2.45 1.15-4.06 1.15-3.13 0-5.78-2.11-6.73-4.96H1.28v3.09A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.28a7.2 7.2 0 0 1 0-4.56V6.63H1.28a12 12 0 0 0 0 10.74l3.99-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.34.61 4.58 1.79l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.63l3.99 3.09C6.22 6.88 8.87 4.77 12 4.77Z"
      />
    </svg>
  );
}
