"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/lib/supabase/client";
import { readApiErrorMessage } from "@/lib/api/error";
import { cashierUrl } from "@/lib/env";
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

type Step = "credentials" | "otp";

function toIndonesianAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "Email atau password salah.";
  if (m.includes("user not found") || m.includes("signups not allowed for otp")) return "Email tidak terdaftar.";
  if (m.includes("too many requests") || m.includes("rate limit")) return "Terlalu banyak percobaan. Silakan tunggu beberapa saat lalu coba lagi.";
  if (m.includes("token has expired") || m.includes("otp has expired") || m.includes("expired")) return "Kode OTP sudah kedaluwarsa. Silakan minta kode baru.";
  if (m.includes("invalid") && (m.includes("otp") || m.includes("token"))) return "Kode OTP salah. Periksa kembali kode yang Anda masukkan.";
  if (m.includes("email not confirmed")) return "Email belum terverifikasi. Silakan verifikasi dengan kode OTP.";
  return message || "Terjadi kesalahan. Silakan coba lagi.";
}

function safeNextPath(): string | null {
  if (typeof window === "undefined") return null;
  const next = new URLSearchParams(window.location.search).get("next");
  if (!next || !next.startsWith("/") || next.startsWith("//")) return null;
  return next;
}

export function LoginForm() {
  const searchParams = useSearchParams();
  const initialEmail = (searchParams.get("email") ?? "").trim().toLowerCase();
  const startInOtp = searchParams.get("otp") === "1" && Boolean(initialEmail);

  const [step, setStep] = useState<Step>(startInOtp ? "otp" : "credentials");
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState("");
  const [cooldown, setCooldown] = useState(startInOtp ? 60 : 0);
  const [otpExpiresIn, setOtpExpiresIn] = useState(startInOtp ? 5 * 60 : 0);
  const [loading, setLoading] = useState(false);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(() => {
    if (startInOtp) {
      return "Kode OTP 6 digit telah dikirim ke email Anda. Masukkan kode untuk melanjutkan.";
    }
    if (searchParams.get("registered") === "1") {
      return "Pendaftaran berhasil. Silakan masuk dan verifikasi kode OTP yang dikirim ke email Anda.";
    }
    if (searchParams.get("paid") === "1") {
      return "Pembayaran berhasil dikonfirmasi. Silakan masuk menggunakan kode OTP.";
    }
    if (searchParams.get("reset") === "success") {
      return "Password berhasil diubah. Silakan masuk dan verifikasi kode OTP.";
    }
    if (searchParams.get("register") === "cancelled") {
      return "Pendaftaran dibatalkan. Anda bisa mendaftar lagi kapan saja.";
    }
    return "";
  });

  const otpRef = useRef<HTMLInputElement>(null);
  const sendOtpGuardRef = useRef(false);

  useEffect(() => {
    try {
      const oauthErr = sessionStorage.getItem("omzetly_oauth_callback_error");
      if (oauthErr) {
        sessionStorage.removeItem("omzetly_oauth_callback_error");
        setError(oauthErr);
        return;
      }
      // Jika user kembali ke /login tapi intent OAuth masih tertinggal,
      // berarti callback tidak menerima code/token dari Supabase (redirect URL tidak di-allow / fallback).
      const pending = sessionStorage.getItem("omzetly_oauth_intent");
      if (pending) {
        sessionStorage.removeItem("omzetly_oauth_intent");
        setError(
          "Login Google tidak selesai (Supabase tidak mengirim code ke callback). " +
          "Buka Supabase Dashboard > Authentication > URL Configuration > Redirect URLs, lalu tambahkan PERSIS: " +
          "https://omzetly.online/auth/callback (klik Save). Setelah itu coba lagi."
        );
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (step !== "otp") return;
    const t = setTimeout(() => otpRef.current?.focus(), 50);
    return () => clearTimeout(t);
  }, [step]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((v) => v - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  useEffect(() => {
    if (otpExpiresIn <= 0) return;
    const t = setTimeout(() => setOtpExpiresIn((v) => v - 1), 1000);
    return () => clearTimeout(t);
  }, [otpExpiresIn]);

  async function sendOtp(targetEmail: string) {
    const { error: otpError } = await supabase.auth.signInWithOtp({
      email: targetEmail,
      options: { shouldCreateUser: false },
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

      // Validasi kredensial dulu
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });
      if (signInError) throw new Error(toIndonesianAuthError(signInError.message));

      // Jangan langsung masuk: signOut lalu kirim OTP
      await supabase.auth.signOut();
      let otpSent = true;
      try {
        await sendOtp(normalizedEmail);
      } catch (otpErr) {
        const raw = otpErr instanceof Error ? otpErr.message : String(otpErr);
        const lower = raw.toLowerCase();
        // Jika rate-limited, kemungkinan OTP sebelumnya sudah terkirim — tetap arahkan ke langkah OTP.
        if (lower.includes("terlalu banyak") || lower.includes("rate limit") || lower.includes("too many") || lower.includes("after ")) {
          otpSent = false;
          setEmail(normalizedEmail);
          setOtp("");
          setCooldown(60);
          setOtpExpiresIn(5 * 60);
          setStep("otp");
          setNotice("Kode OTP sebelumnya kemungkinan sudah terkirim ke email Anda. Cek inbox/spam, lalu masukkan kodenya. Tunggu sebentar sebelum minta kode baru.");
          window.history.replaceState(null, "", `/login?email=${encodeURIComponent(normalizedEmail)}&otp=1`);
          setTimeout(() => otpRef.current?.focus(), 50);
          return;
        }
        throw otpErr;
      }

      if (otpSent) {
        setEmail(normalizedEmail);
        setOtp("");
        setCooldown(60);
        setOtpExpiresIn(5 * 60);
        setStep("otp");
        setNotice("Kode OTP 6 digit telah dikirim ke email Anda.");
        // Simpan state di URL agar kalau page reload/remount, user tetap di langkah OTP.
        window.history.replaceState(null, "", `/login?email=${encodeURIComponent(normalizedEmail)}&otp=1`);
        setTimeout(() => otpRef.current?.focus(), 50);
      }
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
      setError("Masukkan kode OTP yang valid (6 digit).");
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
      if (!accessToken) throw new Error("Sesi verifikasi tidak ditemukan. Silakan coba lagi.");

      // Sinkronkan sesi ke backend Omzetly lalu masuk
      const response = await fetch("/api/auth/oauth/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supabaseAccessToken: accessToken,
          email: normalizedEmail,
          displayName: (data.user?.user_metadata?.display_name as string | undefined) || normalizedEmail.split("@")[0],
          phone: (data.user?.user_metadata?.phone as string | undefined) || undefined,
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        await supabase.auth.signOut().catch(() => undefined);
        throw new Error(readApiErrorMessage(payload, "Gagal membuat sesi aplikasi. Silakan coba lagi."));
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
      window.history.replaceState(null, "", `/login?email=${encodeURIComponent(email.trim().toLowerCase())}&otp=1`);
      otpRef.current?.focus();
    } catch (err) {
      const raw = err instanceof Error ? err.message : "Gagal mengirim ulang kode OTP.";
      const lower = raw.toLowerCase();
      if (lower.includes("terlalu banyak") || lower.includes("rate limit") || lower.includes("too many") || lower.includes("after ")) {
        setError("Terlalu sering minta OTP. Kode sebelumnya mungkin masih valid — cek inbox/spam email Anda, atau tunggu sebentar lalu coba lagi.");
        setCooldown((c) => c > 0 ? c : 30);
      } else {
        setError(raw);
      }
    } finally {
      setIsSendingOtp(false);
    }
  }

  async function handleGoogleLogin() {
    setError("");
    setNotice("");
    try {
      setGoogleLoading(true);
      // Simpan intent di storage (bukan di URL redirectTo) agar redirectTo persis /auth/callback.
      try {
        sessionStorage.setItem("omzetly_oauth_intent", "login");
      } catch {}
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: cashierUrl("/auth/callback"),
          queryParams: { prompt: "select_account" },
        },
      });
      if (oauthError) throw new Error(toIndonesianAuthError(oauthError.message));
      // Redirect terjadi ke /auth/callback (langsung masuk tanpa OTP)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memulai login Google.");
      setGoogleLoading(false);
    }
  }

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="space-y-5">
      <AnimatePresence mode="wait">
        {step === "credentials" ? (
          <motion.form key="credentials" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -8 }} onSubmit={handleContinue} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="mb-1.5 block text-xs font-medium text-slate-700">Email address</label>
              <div className="relative">
                <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input id="login-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="nama@email.com" className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100" />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="login-password" className="block text-xs font-medium text-slate-700">Password</label>
                <Link href="/forgot-password" className="text-[10px] font-medium text-blue-600 hover:text-blue-700">Lupa password?</Link>
              </div>
              <div className="relative">
                <LockKeyhole size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input id="login-password" type={showPassword ? "text" : "password"} autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Masukkan password" className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-11 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100" />
                <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700">
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {notice && <Notice>{notice}</Notice>}
            {error && <ErrorBox>{error}</ErrorBox>}

            <button type="submit" disabled={loading} className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-500 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60">
              {loading ? (<><LoaderCircle size={15} className="animate-spin" />Memproses...</>) : (<>Lanjutkan<ArrowRight size={14} /></>)}
            </button>

            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-100" />
              <span className="text-[10px] text-slate-400">atau</span>
              <div className="h-px flex-1 bg-slate-100" />
            </div>

            <button type="button" onClick={() => void handleGoogleLogin()} disabled={googleLoading || loading} className="flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60">
              {googleLoading ? <LoaderCircle size={15} className="animate-spin" /> : <GoogleIcon />}
              {googleLoading ? "Menghubungkan..." : "Lanjutkan dengan Google"}
            </button>

            <p className="text-center text-[11px] text-slate-500">
              Belum punya akun? <Link href="/register" className="font-semibold text-blue-600 hover:text-blue-700">Daftar</Link>
            </p>
          </motion.form>
        ) : (
          <motion.form key="otp" initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 8 }} onSubmit={handleVerifyOtp} className="space-y-4">
            <div className="rounded-xl border border-blue-100 bg-blue-50/70 px-4 py-3">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-600"><ShieldCheck size={16} /></div>
                <div>
                  <p className="text-xs font-semibold text-blue-900">Verifikasi kode OTP</p>
                  <p className="mt-0.5 text-[11px] leading-5 text-blue-700">Kode 6 digit dikirim ke <span className="font-semibold">{email}</span>. Masukkan kode untuk masuk.</p>
                </div>
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="login-otp" className="block text-xs font-medium text-slate-700">Kode OTP (6 digit)</label>
                <span className={`text-[10px] font-medium ${otpExpiresIn > 0 ? "text-slate-500" : "text-amber-600"}`}>
                  Berlaku: {String(Math.floor(Math.max(0, otpExpiresIn) / 60)).padStart(2, "0")}:{String(Math.max(0, otpExpiresIn) % 60).padStart(2, "0")}
                </span>
              </div>
              <div className="relative">
                <KeyRound size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input ref={otpRef} id="login-otp" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={8} required value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 8))} placeholder="000000" className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3 text-center text-sm font-semibold tracking-[0.35em] text-slate-800 outline-none transition placeholder:font-normal placeholder:tracking-[0.35em] placeholder:text-slate-300 focus:border-blue-400 focus:ring-2 focus:ring-blue-100" />
              </div>
              {otpExpiresIn === 0 && step === "otp" && (
                <p className="mt-1.5 text-[10px] text-amber-600">Kode mungkin sudah kedaluwarsa. Anda masih bisa coba verifikasi, atau kirim ulang kode.</p>
              )}
            </div>

            {notice && <Notice>{notice}</Notice>}
            {error && <ErrorBox>{error}</ErrorBox>}

            <button type="submit" disabled={loading} className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-500 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60">
              {loading ? (<><LoaderCircle size={15} className="animate-spin" />Memverifikasi...</>) : (<>Verifikasi &amp; Masuk<ArrowRight size={14} /></>)}
            </button>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button type="button" onClick={() => { setStep("credentials"); setOtp(""); setError(""); setNotice(""); sendOtpGuardRef.current = false; }} className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 hover:text-slate-700">
                <ArrowLeft size={13} />Kembali
              </button>
              <button type="button" onClick={() => void handleResendOtp()} disabled={isSendingOtp || cooldown > 0} className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-blue-600 hover:text-blue-700 disabled:cursor-not-allowed disabled:text-slate-400">
                <RefreshCw size={13} className={isSendingOtp ? "animate-spin" : ""} />
                {cooldown > 0 ? `Kirim ulang (${cooldown}d)` : isSendingOtp ? "Mengirim..." : "Kirim ulang kode"}
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-2.5 text-xs text-blue-700">{children}</div>;
}
function ErrorBox({ children }: { children: React.ReactNode }) {
  return <div role="alert" className="rounded-lg border border-red-100 bg-red-50 px-3 py-2.5 text-xs text-red-600">{children}</div>;
}
function GoogleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true">
      <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615Z" />
      <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18Z" />
      <path fill="#FBBC05" d="M3.964 10.706A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.706V4.962H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.038l3.007-2.332Z" />
      <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.582C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.962L3.964 7.294C4.672 5.166 6.656 3.58 9 3.58Z" />
    </svg>
  );
}
