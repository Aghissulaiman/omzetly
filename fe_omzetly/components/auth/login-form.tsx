"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { readApiErrorMessage } from "@/lib/api/error";
import {
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  LoaderCircle,
  ArrowRight,
} from "lucide-react";
import Link from "next/link";

export function LoginForm() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    void fetch("/api/auth/session", { cache: "no-store", credentials: "include" })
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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");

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
          rememberMe,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          readApiErrorMessage(
            data,
            "Gagal masuk. Periksa kembali data Anda.",
          ),
        );
      }

      const destination = safeNextPath() ?? "/home";
      // Full navigation ensures the new session cookie is applied consistently.
      window.location.assign(destination);
      return;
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
    setEmail("admin@omzetly.demo");
    setPassword("Admin123!");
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
            Email address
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
            <a
              href="/login"
              className="text-[10px] font-medium text-blue-600 hover:text-blue-700"
            >
              Forgot password?
            </a>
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
              placeholder="Enter your password"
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

        {/* Remember */}
        <div className="flex items-center justify-between">
          <label className="flex cursor-pointer items-center gap-2 text-[11px] text-slate-500">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(event) => setRememberMe(event.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 accent-blue-600"
            />
            Remember me
          </label>
        </div>

        {/* Success notice */}
        {notice && (
          <div
            role="status"
            className="rounded-lg border border-emerald-100 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-600"
          >
            {notice}
          </div>
        )}

        {/* Error */}
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-100 bg-red-50 px-3 py-2.5 text-xs text-red-600"
          >
            {error}
          </div>
        )}

        {/* Submit */}
        <button
          type="submit"
          disabled={loading}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-500 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <>
              <LoaderCircle size={15} className="animate-spin" />
              Signing in...
            </>
          ) : (
            <>
              Sign In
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
              Coba akun admin platform
            </p>
            <p className="mt-1 text-[10px] text-slate-500">
              admin@omzetly.demo
            </p>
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

      {/* Divider */}
      <div className="flex items-center gap-3">
        <div className="h-px flex-1 bg-slate-100" />
        <span className="text-[10px] text-slate-400">Or continue with</span>
        <div className="h-px flex-1 bg-slate-100" />
      </div>

      {/* Google button */}
      <button
        type="button"
        onClick={() => setError("Login Google belum diaktifkan.")}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 transition hover:bg-slate-50"
      >
        <GoogleIcon />
        Sign in with Google
      </button>

      <p className="text-center text-[11px] text-slate-500">
        Belum memiliki akun?{" "}
        <Link
          href="/register"
          className="font-semibold text-blue-600 hover:text-blue-700"
        >
          Buat akun
        </Link>
      </p>
    </motion.div>
  );
}

/**
 * Only allow internal absolute paths for the post-login redirect. Prevents
 * open redirects via `?next=https://…` or protocol-relative URLs.
 */
function safeNextPath(): string | null {
  if (typeof window === "undefined") return null;

  const next = new URLSearchParams(window.location.search).get("next");
  if (!next || !next.startsWith("/") || next.startsWith("//")) return null;
  if (next === "/login" || next.startsWith("/login?") || next.startsWith("/login/")) {
    return null;
  }

  return next;
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" className="h-4 w-4" aria-hidden="true">
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3A12 12 0 1 1 24 12a11.8 11.8 0 0 1 7.9 3l5.7-5.7A20 20 0 1 0 44 24c0-1.2-.1-2.4-.4-3.5Z"
      />
      <path
        fill="#FF3D00"
        d="m6.3 14.7 6.6 4.8A12 12 0 0 1 24 12a11.8 11.8 0 0 1 7.9 3l5.7-5.7A20 20 0 0 0 6.3 14.7Z"
      />
      <path
        fill="#4CAF50"
        d="M24 44a19.9 19.9 0 0 0 13.4-5.2l-6.2-5.2A11.9 11.9 0 0 1 12.8 29l-6.5 5A20 20 0 0 0 24 44Z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3a12 12 0 0 1-4.1 5.6l6.2 5.2A20 20 0 0 0 44 24c0-1.2-.1-2.4-.4-3.5Z"
      />
    </svg>
  );
}
