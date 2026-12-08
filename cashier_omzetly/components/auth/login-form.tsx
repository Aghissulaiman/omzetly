"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  Mail,
} from "lucide-react";

const demo = {
  email: "owner@omzetly.demo",
  password: "Password123!",
};

export function LoginForm() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError("Email dan password wajib diisi.");
      return;
    }

    try {
      setLoading(true);

      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      const data = (await response.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;

      if (!response.ok) {
        throw new Error(
          data?.error?.message ?? "Gagal masuk. Periksa kembali data Anda.",
        );
      }

      router.push("/home");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan. Silakan coba lagi.",
      );
    } finally {
      setLoading(false);
    }
  }

  function fillDemoAccount() {
    setEmail(demo.email);
    setPassword(demo.password);
    setError("");
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-5"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Email */}
        <div>
          <label
            htmlFor="login-email"
            className="mb-1.5 block text-xs font-medium text-slate-700"
          >
            Email
          </label>

          <div className="relative">
            <Mail
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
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

        {/* Password */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="login-password"
              className="block text-xs font-medium text-slate-700"
            >
              Password
            </label>
            <Link
              href="/forgot-password"
              className="text-[11px] font-medium text-blue-600 hover:text-blue-700"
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
              className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-11 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={
                showPassword ? "Sembunyikan password" : "Tampilkan password"
              }
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        {/* Error */}
        {error ? (
          <div
            role="alert"
            className="rounded-lg border border-red-100 bg-red-50 px-3 py-2.5 text-xs text-red-600"
          >
            {error}
          </div>
        ) : null}

        {/* Submit */}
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
              Masuk
              <ArrowRight size={14} />
            </>
          )}
        </button>
      </form>

      {/* Demo account */}
      <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-3.5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold text-slate-800">
              Coba akun demo
            </p>
            <p className="mt-1 text-[10px] text-slate-500">{demo.email}</p>
          </div>
          <button
            type="button"
            onClick={fillDemoAccount}
            className="shrink-0 rounded-md bg-white px-3 py-2 text-[10px] font-semibold text-blue-600 shadow-sm ring-1 ring-blue-100 transition hover:bg-blue-100"
          >
            Isi otomatis
          </button>
        </div>
      </div>

      {/* Info akun */}
      <div className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-center">
        <p className="text-[11px] font-medium text-slate-700">
          Belum punya akun usaha?
        </p>
        <p className="mt-1 text-[10px] leading-4 text-slate-500">
          <Link
            href="/register"
            className="font-semibold text-blue-600 hover:text-blue-700"
          >
            Daftar sekarang
          </Link>{" "}
          atau hubungi owner untuk mendapatkan akses kasir.
        </p>
      </div>
    </motion.div>
  );
}
