"use client";

import { FormEvent, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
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
  ShieldCheck,
} from "lucide-react";
import { readApiErrorMessage } from "@/lib/api/error";

type Step = "email" | "otp" | "password" | "success";

type ForgotPasswordFormProps = {
  year: number;
};

export function ForgotPasswordForm({ year }: ForgotPasswordFormProps) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("email");

  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const otpRef = useRef<HTMLInputElement>(null);

  async function requestOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!email.trim()) {
      setError("Masukkan alamat email terlebih dahulu.");
      return;
    }

    try {
      setLoading(true);

      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          readApiErrorMessage(
            data,
            "Permintaan OTP belum berhasil. Silakan coba lagi.",
          ),
        );
      }

      setStep("otp");
      setMessage(
        data.message ||
          "Jika email terdaftar, kode verifikasi akan dikirim ke alamat tersebut.",
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Terjadi kesalahan. Coba lagi.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function verifyOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!/^\d{6}$/.test(otp)) {
      setError("Masukkan kode OTP 6 digit yang valid.");
      return;
    }

    try {
      setLoading(true);

      const response = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          otp,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          readApiErrorMessage(data, "Kode OTP tidak valid atau kedaluwarsa."),
        );
      }

      if (!data.resetToken) {
        throw new Error(
          "Server belum mengembalikan token reset password. Periksa respons API.",
        );
      }

      setResetToken(data.resetToken);
      setStep("password");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Verifikasi OTP gagal.",
      );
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

      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          resetToken,
          password,
          confirmPassword,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          readApiErrorMessage(data, "Password gagal diperbarui."),
        );
      }

      setStep("success");

      if (data.authenticated === true) {
        setTimeout(() => {
          router.push("/home");
          router.refresh();
        }, 1500);
      } else {
        // Mock lokal belum membuat sesi backend, jadi arahkan ke login.
        setTimeout(() => {
          router.push({
            pathname: "/login",
            query: { reset: "success" },
          } as never);
        }, 1800);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memperbarui password.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function resendOtp() {
    setError("");
    setMessage("");

    try {
      setResending(true);

      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          readApiErrorMessage(data, "Gagal mengirim ulang OTP."),
        );
      }

      setOtp("");
      setMessage("Permintaan kode baru berhasil diproses.");
      otpRef.current?.focus();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal mengirim ulang OTP.",
      );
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
      setResetToken("");
    }
  }

  const stepNumber =
    step === "email" ? 1 : step === "otp" ? 2 : step === "password" ? 3 : 4;

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#f7f9fc] px-4 py-8">
      <div className="w-full max-w-[480px] rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
        {/* Logo */}
        <Link href="/" className="inline-flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500 text-white">
            <Layers3 size={19} />
          </span>
          <span className="text-lg font-bold tracking-tight text-slate-900">
            Omzetly
          </span>
        </Link>

        {step !== "success" && (
          <>
            {/* Progress */}
            <div className="mt-8 flex items-center gap-2">
              {[1, 2, 3].map((number) => (
                <div
                  key={number}
                  className={`h-1.5 flex-1 rounded-full transition ${
                    stepNumber >= number ? "bg-blue-500" : "bg-slate-100"
                  }`}
                />
              ))}
            </div>
            <p className="mt-2 text-right text-[10px] text-slate-400">
              Langkah {stepNumber} dari 3
            </p>
          </>
        )}

        <AnimatePresence mode="wait">
          {step === "email" && (
            <motion.section
              key="email"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="mt-7"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <Mail size={22} />
              </div>

              <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">
                Forgot password?
              </h1>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                Masukkan email yang terhubung dengan akun Omzetly. Kami akan
                mengirimkan kode verifikasi untuk memulihkan akun Anda.
              </p>

              <form onSubmit={requestOtp} className="mt-7 space-y-4">
                <div>
                  <label
                    htmlFor="forgot-email"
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

                <Feedback error={error} message={message} />

                <button
                  type="submit"
                  disabled={loading}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-500 text-xs font-semibold text-white transition hover:bg-blue-600 disabled:opacity-60"
                >
                  {loading ? (
                    <LoaderCircle size={16} className="animate-spin" />
                  ) : (
                    <>
                      Send verification code
                      <ArrowRight size={15} />
                    </>
                  )}
                </button>
              </form>
            </motion.section>
          )}

          {step === "otp" && (
            <motion.section
              key="otp"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="mt-7"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <ShieldCheck size={22} />
              </div>

              <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">
                Verify your email
              </h1>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                Masukkan kode OTP 6 digit yang dikirim ke{" "}
                <span className="font-semibold text-slate-700">{email}</span>.
              </p>

              <form onSubmit={verifyOtp} className="mt-7 space-y-4">
                <div>
                  <label
                    htmlFor="otp"
                    className="mb-2 block text-xs font-medium text-slate-700"
                  >
                    Verification code
                  </label>
                  <input
                    ref={otpRef}
                    id="otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    required
                    value={otp}
                    onChange={(event) =>
                      setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    placeholder="000000"
                    className="h-14 w-full rounded-lg border border-slate-200 bg-white text-center text-2xl font-bold tracking-[0.6em] text-slate-900 outline-none transition placeholder:text-slate-300 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                  />
                  <p className="mt-2 text-[10px] text-slate-400">
                    Kode terdiri dari 6 angka.
                  </p>
                </div>

                <Feedback error={error} message={message} />

                <button
                  type="submit"
                  disabled={loading || otp.length !== 6}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-500 text-xs font-semibold text-white transition hover:bg-blue-600 disabled:opacity-60"
                >
                  {loading ? (
                    <LoaderCircle size={16} className="animate-spin" />
                  ) : (
                    <>
                      Verify code
                      <ArrowRight size={15} />
                    </>
                  )}
                </button>
              </form>

              <div className="mt-5 text-center">
                <p className="text-[11px] text-slate-500">
                  Belum menerima kode?
                </p>
                <button
                  type="button"
                  onClick={resendOtp}
                  disabled={resending}
                  className="mt-1 text-xs font-semibold text-blue-600 hover:text-blue-700 disabled:opacity-50"
                >
                  {resending ? "Mengirim ulang..." : "Kirim ulang OTP"}
                </button>
              </div>
            </motion.section>
          )}

          {step === "password" && (
            <motion.section
              key="password"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="mt-7"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <KeyRound size={22} />
              </div>

              <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">
                Create new password
              </h1>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                Buat password baru yang kuat dan belum pernah Anda gunakan
                sebelumnya.
              </p>

              <form onSubmit={resetPassword} className="mt-7 space-y-4">
                <div>
                  <label
                    htmlFor="new-password"
                    className="mb-1.5 block text-xs font-medium text-slate-700"
                  >
                    New password
                  </label>
                  <div className="relative">
                    <LockKeyhole
                      size={15}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      id="new-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      minLength={8}
                      required
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder="Minimal 8 karakter"
                      className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-11 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((value) => !value)}
                      aria-label="Tampilkan atau sembunyikan password"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                    >
                      {showPassword ? (
                        <EyeOff size={16} />
                      ) : (
                        <Eye size={16} />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="confirm-password"
                    className="mb-1.5 block text-xs font-medium text-slate-700"
                  >
                    Confirm new password
                  </label>
                  <div className="relative">
                    <LockKeyhole
                      size={15}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      id="confirm-password"
                      type={showConfirmPassword ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      value={confirmPassword}
                      onChange={(event) =>
                        setConfirmPassword(event.target.value)
                      }
                      placeholder="Ulangi password baru"
                      className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-11 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setShowConfirmPassword((value) => !value)
                      }
                      aria-label="Tampilkan atau sembunyikan konfirmasi password"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                    >
                      {showConfirmPassword ? (
                        <EyeOff size={16} />
                      ) : (
                        <Eye size={16} />
                      )}
                    </button>
                  </div>
                </div>

                <p className="text-[10px] text-slate-400">
                  Gunakan minimal 8 karakter. Kombinasikan huruf, angka, dan
                  simbol agar lebih kuat.
                </p>

                <Feedback error={error} message={message} />

                <button
                  type="submit"
                  disabled={loading}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-500 text-xs font-semibold text-white transition hover:bg-blue-600 disabled:opacity-60"
                >
                  {loading ? (
                    <LoaderCircle size={16} className="animate-spin" />
                  ) : (
                    <>
                      Reset password
                      <ArrowRight size={15} />
                    </>
                  )}
                </button>
              </form>
            </motion.section>
          )}

          {step === "success" && (
            <motion.section
              key="success"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="py-12 text-center"
            >
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <CheckCircle2 size={34} />
              </div>

              <h1 className="mt-6 text-2xl font-bold text-slate-900">
                Password berhasil diubah!
              </h1>

              <p className="mt-3 text-sm leading-6 text-slate-500">
                Password akun Omzetly Anda telah diperbarui. Silakan masuk
                menggunakan password baru.
              </p>

              <button
                type="button"
                onClick={() => {
                  router.push({
                    pathname: "/login",
                    query: { reset: "success" },
                  } as never);
                }}
                className="mt-7 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-500 text-xs font-semibold text-white transition hover:bg-blue-600"
              >
                Masuk ke akun
                <ArrowRight size={15} />
              </button>

              <p className="mt-4 text-[10px] text-slate-400">
                Jika sesi login otomatis telah dibuat, Anda akan diarahkan ke
                dashboard.
              </p>
            </motion.section>
          )}
        </AnimatePresence>

        {step !== "success" && (
          <div className="mt-8 border-t border-slate-100 pt-5">
            <button
              type="button"
              onClick={step === "email" ? () => router.push("/login") : goBack}
              className="inline-flex items-center gap-2 text-xs font-medium text-slate-500 transition hover:text-blue-600"
            >
              <ArrowLeft size={14} />
              {step === "email" ? "Kembali ke login" : "Kembali"}
            </button>
          </div>
        )}

        <p className="mt-7 text-center text-[10px] text-slate-400">
          © {year} Omzetly. All rights reserved.
        </p>
      </div>
    </main>
  );
}

function Feedback({
  error,
  message,
}: {
  error: string;
  message: string;
}) {
  return (
    <>
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-100 bg-red-50 px-3 py-2.5 text-xs text-red-600"
        >
          {error}
        </div>
      )}

      {message && (
        <div
          role="status"
          className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-2.5 text-xs text-blue-700"
        >
          {message}
        </div>
      )}
    </>
  );
}
