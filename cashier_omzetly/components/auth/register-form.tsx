"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { supabase } from "@/lib/supabase/client";
import { cashierUrl } from "@/lib/env";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  Mail,
  Phone,
  UserRound,
} from "lucide-react";
import { AuthStepIndicator } from "./step-indicator";

function formatPhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (!digits) return "";
  if (digits === "6") return "+6";
  if (digits === "62") return "+62";
  const local = digits.startsWith("62")
    ? digits.slice(2)
    : digits.startsWith("0")
      ? digits.slice(1)
      : digits;
  return local ? `+62${local}` : "+62";
}

const DISPOSABLE_EMAIL_DOMAINS = new Set([
  "mailinator.com",
  "tempmail.com",
  "temp-mail.org",
  "guerrillamail.com",
  "guerrillamail.net",
  "10minutemail.com",
  "yopmail.com",
  "yopmail.fr",
  "yopmail.net",
  "trashmail.com",
  "fakeinbox.com",
  "getnada.com",
  "dispostable.com",
  "maildrop.cc",
  "sharklasers.com",
  "example.com",
  "example.org",
  "example.net",
  "test.com",
  "email.com",
  "localhost",
]);

const BLOCKED_EMAILS = new Set([
  "test@test.com",
  "a@a.com",
  "admin@admin.com",
  "user@example.com",
  "email@email.com",
]);

function validateRealEmail(email: string): string | null {
  const normalized = email.trim().toLowerCase();
  const basic = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!normalized || !basic.test(normalized)) {
    return "Format email tidak valid. Masukkan alamat email yang benar.";
  }
  if (BLOCKED_EMAILS.has(normalized)) {
    return "Masukkan alamat email asli yang aktif agar dapat menerima kode OTP.";
  }
  const [local, domain] = normalized.split("@");
  if (!local || !domain) return "Format email tidak valid. Masukkan alamat email yang benar.";
  if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) {
    return "Masukkan alamat email asli yang aktif agar dapat menerima kode OTP.";
  }
  const domainParts = domain.split(".");
  const tld = domainParts[domainParts.length - 1] ?? "";
  const sld = domainParts[domainParts.length - 2] ?? "";
  if (tld.length < 2 || sld.length < 2 || local.length < 2) {
    return "Masukkan alamat email asli yang aktif agar dapat menerima kode OTP.";
  }
  return null;
}

function toIndonesianAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("user already registered") || m.includes("already been registered")) {
    return "Email sudah terdaftar. Silakan masuk atau gunakan email lain.";
  }
  if (m.includes("invalid email")) return "Format email tidak valid.";
  if (m.includes("too many requests") || m.includes("rate limit")) {
    return "Terlalu banyak percobaan. Silakan tunggu beberapa saat lalu coba lagi.";
  }
  return message || "Terjadi kesalahan. Silakan coba lagi.";
}

export type PendingRegisterProfile = {
  displayName: string;
  email: string;
  phone: string;
  password: string;
};

export const PENDING_REGISTER_KEY = "omzetly_pending_register";

export function RegisterForm() {
  const router = useRouter();
  const params = useSearchParams();

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [agree, setAgree] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const normalizedEmail = email.trim().toLowerCase();
    if (!displayName.trim()) return setError("Nama lengkap wajib diisi.");
    const emailError = validateRealEmail(normalizedEmail);
    if (emailError) return setError(emailError);
    if (!phone.trim() || phone.trim().length < 8) {
      return setError("Nomor telepon/WhatsApp wajib diisi dengan benar.");
    }
    if (!agree) {
      return setError("Centang persetujuan Syarat & Ketentuan dan Kebijakan Privasi.");
    }
    if (password.length < 8) return setError("Password minimal 8 karakter.");
    if (password !== confirm) return setError("Konfirmasi password tidak cocok.");

    try {
      setLoading(true);
      // Step 1: simpan data akun lokal dulu (tanpa OTP / tanpa signUp Supabase)
      const pending: PendingRegisterProfile = {
        displayName: displayName.trim(),
        email: normalizedEmail,
        phone: phone.trim(),
        password,
      };
      sessionStorage.setItem(PENDING_REGISTER_KEY, JSON.stringify(pending));
      router.replace("/register/onboarding");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleRegister() {
    setError("");
    try {
      setGoogleLoading(true);
      // Simpan intent di storage (bukan di URL redirectTo) agar redirectTo persis /auth/callback.
      try {
        sessionStorage.setItem("omzetly_oauth_intent", "register");
      } catch {}
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: cashierUrl("/auth/callback"),
          queryParams: { prompt: "select_account" },
        },
      });
      if (oauthError) throw new Error(toIndonesianAuthError(oauthError.message));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memulai pendaftaran dengan Google.");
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
      <AuthStepIndicator step={1} total={2} label="Data akun" />

      <button
        type="button"
        onClick={() => void handleGoogleRegister()}
        disabled={googleLoading || loading}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {googleLoading ? <LoaderCircle size={15} className="animate-spin" /> : <GoogleIcon />}
        {googleLoading ? "Menghubungkan..." : "Lanjutkan dengan Google"}
      </button>

      <div className="flex items-center gap-3">
        <div className="h-px flex-1 bg-slate-100" />
        <span className="text-[10px] text-slate-400">Atau daftar dengan email</span>
        <div className="h-px flex-1 bg-slate-100" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="register-name" className="mb-1.5 block text-xs font-medium text-slate-700">
            Nama lengkap
          </label>
          <div className="relative">
            <UserRound size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              id="register-name"
              type="text"
              autoComplete="name"
              required
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              placeholder="Nama lengkap Anda"
              className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>

        <div>
          <label htmlFor="register-email" className="mb-1.5 block text-xs font-medium text-slate-700">
            Email
          </label>
          <div className="relative">
            <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              id="register-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="nama@email.com"
              className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
            />
          </div>
          <p className="mt-1.5 text-[11px] leading-5 text-slate-500">
            Gunakan alamat email aktif yang valid. Kode verifikasi OTP 6 digit akan dikirimkan ke email ini.
          </p>
        </div>

        <div>
          <label htmlFor="register-phone" className="mb-1.5 block text-xs font-medium text-slate-700">
            Nomor telepon / WhatsApp
          </label>
          <div className="relative">
            <Phone size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              id="register-phone"
              type="tel"
              autoComplete="tel"
              required
              value={phone}
              onChange={(event) => setPhone(formatPhone(event.target.value))}
              placeholder="+62812xxxxxxx"
              className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>

        <div>
          <label htmlFor="register-password" className="mb-1.5 block text-xs font-medium text-slate-700">
            Password
          </label>
          <div className="relative">
            <LockKeyhole size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              id="register-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Minimal 8 karakter"
              className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-11 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="register-confirm" className="mb-1.5 block text-xs font-medium text-slate-700">
            Konfirmasi password
          </label>
          <div className="relative">
            <LockKeyhole size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              id="register-confirm"
              type={showConfirm ? "text" : "password"}
              autoComplete="new-password"
              required
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              placeholder="Ulangi password"
              className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-11 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
            />
            <button
              type="button"
              onClick={() => setShowConfirm((v) => !v)}
              aria-label={showConfirm ? "Sembunyikan konfirmasi password" : "Tampilkan konfirmasi password"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        <label className="flex cursor-pointer items-start gap-2 text-[11px] leading-5 text-slate-500">
          <input
            type="checkbox"
            checked={agree}
            onChange={(event) => setAgree(event.target.checked)}
            className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 accent-blue-600"
          />
          <span>
            Saya setuju dengan <span className="font-medium text-blue-600">Syarat &amp; Ketentuan</span> dan{" "}
            <span className="font-medium text-blue-600">Kebijakan Privasi</span>.
          </span>
        </label>

        {error && (
          <div role="alert" className="rounded-lg border border-red-100 bg-red-50 px-3 py-2.5 text-xs text-red-600">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-500 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <>
              <LoaderCircle size={15} className="animate-spin" />
              Memproses...
            </>
          ) : (
            <>
              Lanjut
              <ArrowRight size={14} />
            </>
          )}
        </button>
      </form>

      <p className="pb-2 text-center text-[11px] text-slate-500">
        Sudah punya akun?{" "}
        <Link href="/login" className="font-semibold text-blue-600 hover:text-blue-700">
          Masuk
        </Link>
      </p>
    </motion.div>
  );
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
