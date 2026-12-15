"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { readApiErrorMessage } from "@/lib/api/error";
import { supabase } from "@/lib/supabase/client";
import { cashierUrl } from "@/lib/env";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Layers3,
  LoaderCircle,
  LockKeyhole,
  Mail,
  RefreshCw,
} from "lucide-react";

type Step = "email" | "otp" | "password" | "success";

type ForgotPasswordFormProps = {
  year: number;
};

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
  if (m.includes("user not found")) {
    return "Email tidak terdaftar.";
  }
  if (m.includes("password should be at least")) {
    return "Password minimal 8 karakter.";
  }
  if (m.includes("same password")) {
    return "Password baru tidak boleh sama dengan password lama.";
  }
  return message || "Terjadi kesalahan. Silakan coba lagi.";
}

type RecoveryInput = {
  token: string;
  mode: "otp" | "token_hash" | "code";
};

/**
 * Email recovery Supabase bisa berupa kode 6 digit ({{ .Token }}) atau link
 * berisi token_hash / code. Terima ketiganya agar pengguna tidak bingung.
 */
function parseRecoveryInput(input: string): RecoveryInput {
  const raw = input.trim();
  if (!raw) return { token: "", mode: "otp" };
  if (/^\d{6,8}$/.test(raw)) return { token: raw, mode: "otp" };

  try {
    const url = new URL(raw, window.location.origin);
    const hashParams = new URLSearchParams(url.hash.replace(/^#/, ""));
    const tokenHash =
      url.searchParams.get("token_hash") ??
      hashParams.get("token_hash") ??
      url.searchParams.get("token") ??
      hashParams.get("token");
    if (tokenHash) return { token: tokenHash, mode: "token_hash" };
    const code = url.searchParams.get("code") ?? hashParams.get("code");
    if (code) return { token: code, mode: "code" };
  } catch {
    // Bukan URL; lanjut cek sebagai token_hash mentah.
  }

  if (/^[A-Za-z0-9_-]{20,}$/.test(raw)) {
    return { token: raw, mode: "token_hash" };
  }
  return { token: raw, mode: "otp" };
}

export function ForgotPasswordForm({ year }: ForgotPasswordFormProps) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("email");

  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const otpRef = useRef<HTMLInputElement>(null);
  const recoveryAccessTokenRef = useRef<string>("");

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((v) => v - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  async function applyRecoverySession(accessToken: string, sessionEmail?: string) {
    if (!accessToken) {
      throw new Error("Sesi pemulihan tidak ditemukan. Silakan ulangi verifikasi OTP.");
    }
    recoveryAccessTokenRef.current = accessToken;
    if (sessionEmail) setEmail(sessionEmail.trim().toLowerCase());
    setError("");
    setMessage("Kode terverifikasi. Silakan buat password baru.");
    setStep("password");
  }

  async function verifyRecovery(input: string) {
    const { token, mode } = parseRecoveryInput(input);
    if (!token) throw new Error("Masukkan kode OTP yang valid.");

    if (mode === "code") {
      const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(token);
      if (exchangeError) throw new Error(toIndonesianAuthError(exchangeError.message));
      await applyRecoverySession(
        data.session?.access_token ?? "",
        data.session?.user?.email,
      );
      return;
    }

    const type = "recovery" as const;
    const { data, error: verifyError } = await supabase.auth.verifyOtp(
      mode === "token_hash"
        ? { token_hash: token, type }
        : { email: email.trim().toLowerCase(), token, type },
    );
    if (verifyError) throw new Error(toIndonesianAuthError(verifyError.message));
    await applyRecoverySession(
      data.session?.access_token ?? "",
      data.session?.user?.email,
    );
  }

  // Jika email memakai template link, Supabase mengembalikan token_hash ke halaman ini.
  useEffect(() => {
    const url = new URL(window.location.href);
    const hashParams = new URLSearchParams(url.hash.replace(/^#/, ""));
    const isRecovery =
      url.searchParams.get("type") === "recovery" ||
      hashParams.get("type") === "recovery";
    if (!isRecovery) return;

    const tokenHash =
      url.searchParams.get("token_hash") ??
      hashParams.get("token_hash") ??
      url.searchParams.get("token") ??
      hashParams.get("token");
    const emailFromUrl =
      url.searchParams.get("email") ?? hashParams.get("email");

    // Hapus token dari URL supaya tidak terpakai ulang saat refresh.
    url.searchParams.delete("token_hash");
    url.searchParams.delete("token");
    url.searchParams.delete("type");
    url.searchParams.delete("email");
    url.hash = "";
    window.history.replaceState({}, "", `${url.pathname}${url.search}`);

    void (async () => {
      try {
        setLoading(true);
        if (emailFromUrl) setEmail(emailFromUrl.toLowerCase());

        // Template link Supabase langsung membuat sesi recovery. Tunggu
        // sebentar karena Supabase mem-parsing token dari URL secara async.
        let recoverySession: Awaited<
          ReturnType<typeof supabase.auth.getSession>
        >["data"]["session"] = null;
        for (let attempt = 0; attempt < 10; attempt += 1) {
          const { data } = await supabase.auth.getSession();
          if (data.session?.access_token) {
            recoverySession = data.session;
            break;
          }
          await new Promise((resolve) => setTimeout(resolve, 200));
        }
        if (recoverySession?.access_token) {
          await applyRecoverySession(
            recoverySession.access_token,
            recoverySession.user?.email,
          );
          return;
        }
        if (tokenHash) {
          await verifyRecovery(tokenHash);
          return;
        }
        throw new Error("Tautan pemulihan tidak valid atau sudah kedaluwarsa.");
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Verifikasi OTP gagal.",
        );
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function requestOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      setError("Masukkan alamat email terlebih dahulu.");
      return;
    }

    try {
      setLoading(true);
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        normalizedEmail,
        { redirectTo: cashierUrl("/forgot-password") },
      );
      if (resetError) throw new Error(toIndonesianAuthError(resetError.message));

      setEmail(normalizedEmail);
      setStep("otp");
      setCooldown(60);
      setMessage("Kode OTP reset password telah dikirim ke email Anda.");
      setTimeout(() => otpRef.current?.focus(), 50);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan. Coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  async function verifyOtpCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    const token = otp.trim();
    if (!token) {
      setError("Masukkan kode OTP yang valid (6 digit).");
      return;
    }

    try {
      setLoading(true);
      await verifyRecovery(token);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verifikasi OTP gagal.");
    } finally {
      setLoading(false);
    }
  }

  async function resetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (password.length < 8) {
      setError("Password minimal 8 karakter.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Konfirmasi password tidak sama.");
      return;
    }

    try {
      setLoading(true);

      // 1) Update password di Supabase Auth
      const { error: updateError } = await supabase.auth.updateUser({
        password,
      });
      if (updateError) throw new Error(toIndonesianAuthError(updateError.message));

      // 2) Sinkronkan password ke database aplikasi (agar login backend tetap bekerja)
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken =
        sessionData.session?.access_token ?? recoveryAccessTokenRef.current;
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
          confirmPassword,
          supabaseAccessToken: accessToken,
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(readApiErrorMessage(payload, "Password gagal diperbarui di sistem aplikasi."));
      }

      // Bersihkan sesi recovery Supabase
      await supabase.auth.signOut().catch(() => undefined);

      setStep("success");
      setMessage("Password berhasil diperbarui. Silakan masuk dengan password baru.");
      setTimeout(() => {
        router.push("/login?reset=success");
      }, 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memperbarui password.");
    } finally {
      setLoading(false);
    }
  }

  async function resendOtp() {
    if (resending || cooldown > 0) return;
    setError("");
    setMessage("");
    try {
      setResending(true);
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        email.trim().toLowerCase(),
        { redirectTo: cashierUrl("/forgot-password") },
      );
      if (resetError) throw new Error(toIndonesianAuthError(resetError.message));
      setCooldown(60);
      setOtp("");
      setMessage("Kode OTP baru telah dikirim ke email Anda.");
      otpRef.current?.focus();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengirim ulang kode OTP.");
    } finally {
      setResending(false);
    }
  }

  function goBack() {
    setError("");
    setMessage("");
    if (step === "otp") {
      setStep("email");
      setOtp("");
    } else if (step === "password") {
      setStep("otp");
    }
  }

  const stepNumber = step === "email" ? 1 : step === "otp" ? 2 : step === "password" ? 3 : 4;

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#f7f9fc] px-4 py-8">
      <div className="w-full max-w-[480px] rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
        <Link href="/" className="inline-flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500 text-white">
            <Layers3 size={19} />
          </span>
          <span className="text-lg font-bold tracking-tight text-slate-900">Omzetly</span>
        </Link>

        {step !== "success" && (
          <>
            <div className="mt-8 flex items-center gap-2">
              {[1, 2, 3].map((number) => (
                <div
                  key={number}
                  className={`h-1.5 flex-1 rounded-full transition ${stepNumber >= number ? "bg-blue-500" : "bg-slate-100"}`}
                />
              ))}
            </div>
            <p className="mt-2 text-right text-[10px] text-slate-400">Langkah {stepNumber} dari 3</p>
          </>
        )}

        <AnimatePresence mode="wait">
          {step === "email" && (
            <motion.section key="email" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="mt-7">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <Mail size={22} />
              </div>
              <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">Lupa password?</h1>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                Masukkan email yang terhubung dengan akun Omzetly. Kami akan mengirimkan kode OTP 6 digit untuk memulihkan akun Anda.
              </p>

              <form onSubmit={requestOtp} className="mt-7 space-y-4">
                <div>
                  <label htmlFor="forgot-email" className="mb-1.5 block text-xs font-medium text-slate-700">Email address</label>
                  <div className="relative">
                    <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      id="forgot-email"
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

                {error && <ErrorBox>{error}</ErrorBox>}

                <button type="submit" disabled={loading} className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-500 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60">
                  {loading ? (<><LoaderCircle size={15} className="animate-spin" />Mengirim kode...</>) : (<>Kirim kode OTP<ArrowRight size={14} /></>)}
                </button>
              </form>

              <p className="mt-6 text-center text-[11px] text-slate-500">
                Ingat password Anda?{" "}
                <Link href="/login" className="font-semibold text-blue-600 hover:text-blue-700">Kembali ke login</Link>
              </p>
            </motion.section>
          )}

          {step === "otp" && (
            <motion.section key="otp" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="mt-7">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <KeyRound size={22} />
              </div>
              <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">Verifikasi kode OTP</h1>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                Masukkan kode 6 digit yang dikirim ke <span className="font-semibold text-slate-700">{email}</span>.
                Boleh juga tempel link pemulihan dari email tersebut.
              </p>

              <form onSubmit={verifyOtpCode} className="mt-7 space-y-4">
                <div>
                  <label htmlFor="forgot-otp" className="mb-1.5 block text-xs font-medium text-slate-700">Kode OTP</label>
                  <div className="relative">
                    <KeyRound size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      ref={otpRef}
                      id="forgot-otp"
                      type="text"
                      inputMode="text"
                      autoComplete="one-time-code"
                      maxLength={500}
                      required
                      value={otp}
                      onChange={(event) => setOtp(event.target.value.trim().slice(0, 500))}
                      placeholder="000000"
                      className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3 text-center text-sm font-semibold tracking-[0.18em] text-slate-800 outline-none transition placeholder:font-normal placeholder:tracking-[0.18em] placeholder:text-slate-300 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                </div>

                {message && <InfoBox>{message}</InfoBox>}
                {error && <ErrorBox>{error}</ErrorBox>}

                <button type="submit" disabled={loading} className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-500 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60">
                  {loading ? (<><LoaderCircle size={15} className="animate-spin" />Memverifikasi...</>) : (<>Verifikasi kode<ArrowRight size={14} /></>)}
                </button>

                <div className="flex items-center justify-between gap-3 text-[11px]">
                  <button type="button" onClick={() => void resendOtp()} disabled={resending || cooldown > 0} className="flex items-center gap-1.5 font-semibold text-blue-600 transition hover:text-blue-700 disabled:cursor-not-allowed disabled:text-slate-400">
                    <RefreshCw size={12} className={resending ? "animate-spin" : undefined} />
                    {resending ? "Mengirim..." : cooldown > 0 ? `Kirim ulang (${cooldown}s)` : "Kirim ulang kode"}
                  </button>
                  <button type="button" onClick={goBack} className="flex items-center gap-1 font-medium text-slate-500 hover:text-slate-700">
                    <ArrowLeft size={12} />Ubah email
                  </button>
                </div>
              </form>
            </motion.section>
          )}

          {step === "password" && (
            <motion.section key="password" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="mt-7">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <LockKeyhole size={22} />
              </div>
              <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">Buat password baru</h1>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                Password baru Anda harus berbeda dari password sebelumnya.
              </p>

              <form onSubmit={resetPassword} className="mt-7 space-y-4">
                <div>
                  <label htmlFor="new-password" className="mb-1.5 block text-xs font-medium text-slate-700">Password baru</label>
                  <div className="relative">
                    <LockKeyhole size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      id="new-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder="Min. 8 karakter"
                      className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-11 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                    />
                    <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700">
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="confirm-password" className="mb-1.5 block text-xs font-medium text-slate-700">Konfirmasi password baru</label>
                  <div className="relative">
                    <LockKeyhole size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      id="confirm-password"
                      type={showConfirmPassword ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      placeholder="Ulangi password baru"
                      className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-11 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                    />
                    <button type="button" onClick={() => setShowConfirmPassword((v) => !v)} aria-label={showConfirmPassword ? "Sembunyikan password" : "Tampilkan password"} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700">
                      {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                {message && <InfoBox>{message}</InfoBox>}
                {error && <ErrorBox>{error}</ErrorBox>}

                <button type="submit" disabled={loading} className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-500 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60">
                  {loading ? (<><LoaderCircle size={15} className="animate-spin" />Menyimpan...</>) : (<>Simpan password baru<ArrowRight size={14} /></>)}
                </button>
              </form>
            </motion.section>
          )}

          {step === "success" && (
            <motion.section key="success" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="mt-10 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <CheckCircle2 size={28} />
              </div>
              <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">Password berhasil diubah</h1>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                Password akun Anda sudah diperbarui. Anda akan diarahkan ke halaman login.
              </p>
              <Link href="/login?reset=success" className="mt-7 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-500 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-600">
                Ke halaman login
                <ArrowRight size={14} />
              </Link>
            </motion.section>
          )}
        </AnimatePresence>

        <p className="mt-8 text-center text-[11px] text-slate-400">© {year} Omzetly. All rights reserved.</p>
      </div>
    </main>
  );
}

function InfoBox({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-2.5 text-xs text-blue-700">{children}</div>;
}
function ErrorBox({ children }: { children: React.ReactNode }) {
  return <div role="alert" className="rounded-lg border border-red-100 bg-red-50 px-3 py-2.5 text-xs text-red-600">{children}</div>;
}
