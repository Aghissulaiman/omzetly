"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { readApiErrorMessage } from "@/lib/api/error";
import { supabase } from "@/lib/supabase/client";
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
  if (!local || !domain) {
    return "Format email tidak valid. Masukkan alamat email yang benar.";
  }
  if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) {
    return "Masukkan alamat email asli yang aktif agar dapat menerima kode OTP.";
  }
  // Tolak domain yang terlalu pendek/tidak realistis (mis. a@a.co) atau pola uji umum
  const domainParts = domain.split(".");
  const tld = domainParts[domainParts.length - 1] ?? "";
  const sld = domainParts[domainParts.length - 2] ?? "";
  if (tld.length < 2 || sld.length < 2) {
    return "Masukkan alamat email asli yang aktif agar dapat menerima kode OTP.";
  }
  if (local.length < 2) {
    return "Masukkan alamat email asli yang aktif agar dapat menerima kode OTP.";
  }
  return null;
}

function toIndonesianAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("user already registered") || m.includes("already been registered")) {
    return "Email sudah terdaftar. Silakan masuk atau gunakan email lain.";
  }
  if (m.includes("password should be at least")) {
    return "Password minimal 6 karakter.";
  }
  if (m.includes("invalid email")) {
    return "Format email tidak valid.";
  }
  if (m.includes("too many requests") || m.includes("rate limit")) {
    return "Terlalu banyak percobaan. Silakan tunggu beberapa saat lalu coba lagi.";
  }
  if (
    m.includes("unable to validate email address") ||
    m.includes("email address is invalid") ||
    m.includes("email address not accepted") ||
    m.includes("bounce") ||
    m.includes("undeliver")
  ) {
    return "Alamat email tidak dapat menerima kode verifikasi. Periksa kembali alamat email Anda dan gunakan email aktif yang valid.";
  }
  if (m.includes("error sending") || m.includes("smtp") || m.includes("mail")) {
    return "Kode verifikasi gagal dikirim ke email tersebut. Pastikan alamat email aktif dan benar, lalu coba lagi.";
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
  const [cancelling, setCancelling] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const normalizedEmail = email.trim().toLowerCase();
    if (!displayName.trim()) {
      setError("Nama lengkap wajib diisi.");
      return;
    }
    const emailError = validateRealEmail(normalizedEmail);
    if (emailError) {
      setError(emailError);
      return;
    }
    if (!phone.trim() || phone.trim().length < 8) {
      setError("Nomor telepon/WhatsApp wajib diisi dengan benar.");
      return;
    }
    if (!agree) {
      setError("Centang persetujuan Syarat & Ketentuan dan Kebijakan Privasi.");
      return;
    }
    if (password.length < 8) {
      setError("Password minimal 8 karakter.");
      return;
    }
    if (password !== confirm) {
      setError("Konfirmasi password tidak cocok.");
      return;
    }

    try {
      setLoading(true);

      // 1) Daftar via Supabase Auth (mengirim OTP 6 digit sesuai konfigurasi Supabase)
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          data: {
            display_name: displayName.trim(),
            phone: phone.trim(),
          },
        },
      });

      if (signUpError) {
        throw new Error(toIndonesianAuthError(signUpError.message));
      }

      // Jika Supabase mengembalikan user yang identitasnya sudah ada dan belum ada session,
      // tetap lanjut ke verifikasi (Supabase bisa mengirim ulang OTP tergantung config).
      // Simpan profil pending agar bisa disinkronkan ke DB aplikasi setelah OTP diverifikasi.
      const pending: PendingRegisterProfile = {
        displayName: displayName.trim(),
        email: normalizedEmail,
        phone: phone.trim(),
        password,
      };
      sessionStorage.setItem(PENDING_REGISTER_KEY, JSON.stringify(pending));

      // Jika user sudah terkonfirmasi (mis. confirm email dimatikan), langsung sinkronkan.
      if (data.session && data.user?.email_confirmed_at) {
        const syncRes = await fetch("/api/auth/register/complete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(pending),
        });
        const syncData = await syncRes.json().catch(() => ({}));
        if (!syncRes.ok) {
          throw new Error(
            readApiErrorMessage(syncData, "Gagal menyinkronkan data akun. Silakan coba lagi."),
          );
        }
        window.location.assign("/home");
        return;
      }

      const search = new URLSearchParams({ email: normalizedEmail });
      router.push(`/register/verify?${search.toString()}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCancel() {
    if (cancelling) return;
    const confirmed = window.confirm("Batalkan pendaftaran? Data akun yang belum diverifikasi akan dihapus.");
    if (!confirmed) return;
    try {
      setCancelling(true);
      sessionStorage.removeItem(PENDING_REGISTER_KEY);
      if (email.trim()) {
        await fetch("/api/auth/register/cancel", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: email.trim() }),
        }).catch(() => undefined);
      }
      await supabase.auth.signOut().catch(() => undefined);
    } finally {
      window.location.assign("/login?register=cancelled");
    }
  }

  async function handleGoogleRegister() {
    setError("");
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
      <AuthStepIndicator step={1} label="Data akun" />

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
            Email address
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
              inputMode="tel"
              autoComplete="tel"
              required
              value={phone}
              onChange={(event) => setPhone(formatPhone(event.target.value))}
              placeholder="+62812xxxxxxx"
              className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                minLength={8}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Min. 8 karakter"
                className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-10 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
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
                minLength={8}
                required
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
                placeholder="Ulangi password"
                className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-10 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((value) => !value)}
                aria-label={showConfirm ? "Sembunyikan konfirmasi password" : "Tampilkan konfirmasi password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
        </div>

        <label className="flex cursor-pointer items-start gap-2 text-[11px] leading-5 text-slate-500">
          <input
            type="checkbox"
            checked={agree}
            onChange={(event) => setAgree(event.target.checked)}
            className="mt-1 h-3.5 w-3.5 shrink-0 rounded border-slate-300 accent-blue-600"
          />
          <span>
            Dengan melanjutkan, saya menyetujui{" "}
            <Link href="/terms" target="_blank" className="font-semibold text-blue-600 hover:underline">
              Syarat & Ketentuan
            </Link>{" "}
            serta{" "}
            <Link href="/privacy" target="_blank" className="font-semibold text-blue-600 hover:underline">
              Kebijakan Privasi
            </Link>{" "}
            Omzetly.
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
              Membuat akun...
            </>
          ) : (
            <>
              Daftar & Kirim OTP
              <ArrowRight size={14} />
            </>
          )}
        </button>
      </form>

      <div className="space-y-3 border-t border-slate-100 pt-4 text-center text-[11px] text-slate-500">
        <p>
          Sudah punya akun?{" "}
          <Link href="/login" className="font-semibold text-blue-600 hover:text-blue-700">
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
