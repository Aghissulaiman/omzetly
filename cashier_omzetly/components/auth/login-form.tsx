"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { readApiErrorMessage } from "@/lib/api/error";
import { supabase } from "@/lib/supabase/client";
import {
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
import Link from "next/link";

type Step = "credentials" | "otp";

function toIndonesianAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) {
    return "Email atau password salah.";
  }
  if (m.includes("email not confirmed")) {
    return "Email belum terverifikasi. Silakan lanjutkan verifikasi OTP.";
  }
  if (m.includes("too many requests") || m.includes("rate limit")) {
    return "Terlalu banyak percobaan. Silakan tunggu beberapa saat lalu coba lagi.";
  }
  if (m.includes("user not found")) {
    return "Email tidak terdaftar.";
  }
  if (m.includes("token has expired") || m.includes("otp has expired")) {
    return "Kode OTP sudah kedaluwarsa. Silakan minta kode baru.";
  }
  if (m.includes("invalid") && m.includes("otp")) {
    return "Kode OTP salah. Periksa kembali kode yang Anda masukkan.";
  }
  if (m.includes("otp_disabled") || m.includes("signups not allowed")) {
    return "Pengiriman OTP tidak tersedia. Hubungi admin.";
  }
  return message || "Terjadi kesalahan. Silakan coba lagi.";
}

export function LoginForm() {
  const [step, setStep] = useState<Step>("credentials");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  const [otp, setOtp] = useState("");
  const [cooldown, setCooldown] = useState(0);

  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const otpRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    void fetch("/api/auth/session", {
      cache: "no-store",
      credentials: "include",
    })
      .then((res) => res.json().catch(() => null))
      .then((data) => {
        if (!active) return;
        if (data?.authenticated) {
          window.location.assign(safeNextPath() ?? "/home");
        }
      })
      .catch(() => {
        // Abaikan: user tetap bisa login manual.
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!window.location.search.includes("reset=success")) return;
    const timer = window.setTimeout(() => {
      setNotice("Password berhasil diubah. Silakan masuk dengan password baru.");
      const params = new URLSearchParams(window.location.search);
      params.delete("reset");
      const query = params.toString();
      window.history.replaceState(null, "", query ? `/login?${query}` : "/login");
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!window.location.search.includes("register=cancelled")) return;
    const timer = window.setTimeout(() => {
      setNotice("Pendaftaran dibatalkan. Anda bisa mendaftar lagi kapan saja.");
      const params = new URLSearchParams(window.location.search);
      params.delete("register");
      const query = params.toString();
      window.history.replaceState(null, "", query ? `/login?${query}` : "/login");
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((v) => v - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  async function handleCredentialsSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      setError("Email dan password wajib diisi.");
      return;
    }

    try {
      setLoading(true);

      // 1) Validasi kredensial via Supabase Auth
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });

      if (signInError) {
        throw new Error(toIndonesianAuthError(signInError.message));
      }

      // 2) Segera signOut agar sesi belum aktif sebelum OTP diverifikasi
      await supabase.auth.signOut();

      // 3) Kirim OTP login ke email
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email: normalizedEmail,
        options: { shouldCreateUser: false },
      });

      if (otpError) {
        throw new Error(toIndonesianAuthError(otpError.message));
      }

      setEmail(normalizedEmail);
      setOtp("");
      setCooldown(60);
      setStep("otp");
      setNotice("Kode OTP telah dikirim ke email Anda. Masukkan kode untuk melanjutkan.");
      setTimeout(() => otpRef.current?.focus(), 50);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");

    const normalizedEmail = email.trim().toLowerCase();
    const token = otp.trim();

    if (!/^\d{6}$/.test(token)) {
      setError("Masukkan kode OTP 6 digit yang valid.");
      return;
    }

    try {
      setLoading(true);

      // 4) Verifikasi OTP Supabase (type: email untuk login OTP)
      const { data, error: verifyError } = await supabase.auth.verifyOtp({
        email: normalizedEmail,
        token,
        type: "email",
      });

      if (verifyError) {
        throw new Error(toIndonesianAuthError(verifyError.message));
      }

      if (!data.session) {
        throw new Error("Verifikasi OTP berhasil, tetapi sesi Supabase tidak ditemukan.");
      }

      // 5) Simpan sesi sesuai mekanisme projek (cookie backend session)
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: normalizedEmail,
          password,
          rememberMe,
          supabaseAccessToken: data.session.access_token,
        }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        // Jika backend menolak, bersihkan sesi Supabase agar tidak setengah-login
        await supabase.auth.signOut().catch(() => undefined);
        throw new Error(
          readApiErrorMessage(payload, "Gagal membuat sesi aplikasi. Silakan coba lagi."),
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
    if (resending || cooldown > 0) return;
    setError("");
    setNotice("");
    try {
      setResending(true);
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email: email.trim().toLowerCase(),
        options: { shouldCreateUser: false },
      });
      if (otpError) throw new Error(toIndonesianAuthError(otpError.message));
      setCooldown(60);
      setOtp("");
      setNotice("Kode OTP baru telah dikirim ke email Anda.");
      otpRef.current?.focus();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengirim ulang kode OTP.");
    } finally {
      setResending(false);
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
            onSubmit={handleCredentialsSubmit}
            className="space-y-4"
          >
            <div>
              <label htmlFor="login-email" className="mb-1.5 block text-xs font-medium text-slate-700">
                Email address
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
                  placeholder="nama@email.com"
                  className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="login-password" className="block text-xs font-medium text-slate-700">
                  Password
                </label>
                <Link href="/forgot-password" className="text-[10px] font-medium text-blue-600 hover:text-blue-700">
                  Lupa password?
                </Link>
              </div>
              <div className="relative">
                <LockKeyhole size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Masukkan password"
                  className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-11 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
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

            <div className="flex items-center justify-between">
              <label className="flex cursor-pointer items-center gap-2 text-[11px] text-slate-500">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(event) => setRememberMe(event.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 accent-blue-600"
                />
                Ingat saya
              </label>
            </div>

            {notice && <Notice>{notice}</Notice>}
            {error && <ErrorBox>{error}</ErrorBox>}

            <button
              type="submit"
              disabled={loading}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-500 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60"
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
            <div className="rounded-xl border border-blue-100 bg-blue-50/70 px-4 py-3">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-600">
                  <ShieldCheck size={16} />
                </div>
                <div>
                  <p className="text-xs font-semibold text-blue-900">Verifikasi kode OTP</p>
                  <p className="mt-0.5 text-[11px] leading-5 text-blue-700">
                    Kami mengirim kode 6 digit ke <span className="font-semibold">{email}</span>.
                    Masukkan kode untuk menyelesaikan proses masuk.
                  </p>
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="login-otp" className="mb-1.5 block text-xs font-medium text-slate-700">
                Kode OTP (6 digit)
              </label>
              <div className="relative">
                <KeyRound size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  ref={otpRef}
                  id="login-otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  required
                  value={otp}
                  onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="000000"
                  className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3 text-center text-sm font-semibold tracking-[0.35em] text-slate-800 outline-none transition placeholder:font-normal placeholder:tracking-[0.35em] placeholder:text-slate-300 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            {notice && <Notice>{notice}</Notice>}
            {error && <ErrorBox>{error}</ErrorBox>}

            <button
              type="submit"
              disabled={loading}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-500 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <LoaderCircle size={15} className="animate-spin" />
                  Memverifikasi...
                </>
              ) : (
                <>
                  Verifikasi & Masuk
                  <ArrowRight size={14} />
                </>
              )}
            </button>

            <div className="flex items-center justify-between gap-3 text-[11px]">
              <button
                type="button"
                onClick={() => void handleResendOtp()}
                disabled={resending || cooldown > 0}
                className="flex items-center gap-1.5 font-semibold text-blue-600 transition hover:text-blue-700 disabled:cursor-not-allowed disabled:text-slate-400"
              >
                <RefreshCw size={12} className={resending ? "animate-spin" : undefined} />
                {resending ? "Mengirim..." : cooldown > 0 ? `Kirim ulang (${cooldown}s)` : "Kirim ulang kode"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep("credentials");
                  setOtp("");
                  setError("");
                  setNotice("");
                }}
                className="flex items-center gap-1 font-medium text-slate-500 hover:text-slate-700"
              >
                <ArrowLeft size={12} />
                Ubah email
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      <div className="flex items-center gap-3">
        <div className="h-px flex-1 bg-slate-100" />
        <span className="text-[10px] text-slate-400">Atau lanjutkan dengan</span>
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

      <p className="text-center text-[11px] text-slate-500">
        Belum punya akun?{" "}
        <Link href="/register" className="font-semibold text-blue-600 hover:text-blue-700">
          Buat akun
        </Link>
      </p>
    </motion.div>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div role="status" className="rounded-lg border border-emerald-100 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-700">
      {children}
    </div>
  );
}

function ErrorBox({ children }: { children: React.ReactNode }) {
  return (
    <div role="alert" className="rounded-lg border border-red-100 bg-red-50 px-3 py-2.5 text-xs text-red-600">
      {children}
    </div>
  );
}

function safeNextPath(): string | null {
  if (typeof window === "undefined") return null;
  const next = new URLSearchParams(window.location.search).get("next");
  if (!next || !next.startsWith("/") || next.startsWith("//")) return null;
  if (next === "/login" || next.startsWith("/login?") || next.startsWith("/login/")) return null;
  return next;
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" className="h-4 w-4" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3A12 12 0 1 1 24 12a11.8 11.8 0 0 1 7.9 3l5.7-5.7A20 20 0 1 0 44 24c0-1.2-.1-2.4-.4-3.5Z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8A12 12 0 0 1 24 12a11.8 11.8 0 0 1 7.9 3l5.7-5.7A20 20 0 0 0 6.3 14.7Z" />
      <path fill="#4CAF50" d="M24 44a19.9 19.9 0 0 0 13.4-5.2l-6.2-5.2A11.9 11.9 0 0 1 12.8 29l-6.5 5A20 20 0 0 0 24 44Z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3a12 12 0 0 1-4.1 5.6l6.2 5.2A20 20 0 0 0 44 24c0-1.2-.1-2.4-.4-3.5Z" />
    </svg>
  );
}
