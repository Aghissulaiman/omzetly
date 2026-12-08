"use client";

import { FormEvent, useRef, useState } from "react";
import { motion } from "framer-motion";
import { readApiErrorMessage } from "@/lib/api/error";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  Mail,
  Store,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import type { Route } from "next";

type Plan = {
  id: string;
  name: string;
  price: string;
  period: string;
  description: string;
  features: string[];
  highlighted?: boolean;
};

const plans: Plan[] = [
  {
    id: "free",
    name: "Coba Gratis",
    price: "Rp0",
    period: "/ 30 hari",
    description: "Kenali Omzetly dan mulai rapikan operasional usaha.",
    features: [
      "Akses fitur paket Tumbuh",
      "Tanpa kartu kredit",
      "Bisa upgrade kapan saja",
    ],
  },
  {
    id: "growth",
    name: "Tumbuh",
    price: "Rp149.000",
    period: "/ bulan",
    description: "Untuk bisnis yang ingin mengelola operasional lebih rapi.",
    features: [
      "Pencatatan transaksi kasir",
      "Manajemen stok bahan",
      "Laporan penjualan dasar",
      "Satu cabang usaha",
    ],
  },
  {
    id: "business",
    name: "Bisnis",
    price: "Rp299.000",
    period: "/ bulan",
    description: "Kontrol bisnis lebih luas untuk usaha yang berkembang.",
    features: [
      "Semua fitur paket Tumbuh",
      "Laporan keuangan dan margin",
      "Analisis penjualan dan stok",
      "Multi cabang dan hak akses tim",
    ],
    highlighted: true,
  },
];

const initialValues = {
  tenantName: "",
  displayName: "",
  email: "",
  password: "",
  businessType: "",
  legalName: "",
};

export function RegisterForm() {
  const carouselRef = useRef<HTMLDivElement>(null);

  const [values, setValues] = useState(initialValues);
  const [selectedPlan, setSelectedPlan] = useState("business");
  const [showPassword, setShowPassword] = useState(false);
  const [agree, setAgree] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [registered, setRegistered] = useState<{
    email: string;
    tenantName: string;
    plan: string;
    planName: string;
  } | null>(null);

  function updateField(field: keyof typeof initialValues, value: string) {
    setValues((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function scrollPlans(direction: "left" | "right") {
    if (!carouselRef.current) return;

    carouselRef.current.scrollBy({
      left: direction === "right" ? 280 : -280,
      behavior: "smooth",
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (
      !values.tenantName.trim() ||
      !values.displayName.trim() ||
      !values.email.trim() ||
      !values.password ||
      !values.businessType
    ) {
      setError("Mohon lengkapi seluruh field yang wajib diisi.");
      return;
    }

    if (values.password.length < 8) {
      setError("Password minimal terdiri dari 8 karakter.");
      return;
    }

    if (!agree) {
      setError("Silakan setujui Syarat dan Ketentuan terlebih dahulu.");
      return;
    }

    try {
      setLoading(true);

      // Pertahankan payload sesuai kontrak API register yang sudah ada.
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          tenantName: values.tenantName.trim(),
          displayName: values.displayName.trim(),
          email: values.email.trim(),
          password: values.password,
          businessType: values.businessType,
          legalName: values.legalName.trim(),
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          readApiErrorMessage(data, "Pendaftaran gagal. Silakan coba lagi."),
        );
      }

      const createdUser = (
        data as { user?: { email?: string; tenantName?: string } }
      ).user;
      const chosenPlan = plans.find((plan) => plan.id === selectedPlan) ?? plans[0];
      setRegistered({
        email: createdUser?.email ?? values.email.trim(),
        tenantName: createdUser?.tenantName ?? values.tenantName.trim(),
        plan: chosenPlan.id,
        planName: chosenPlan.name,
      });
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

  if (registered) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="space-y-5"
      >
        <div className="rounded-lg border border-emerald-100 bg-emerald-50 px-4 py-3.5">
          <p className="text-sm font-semibold text-emerald-700">
            Akun berhasil dibuat!
          </p>
          <p className="mt-1 text-xs leading-5 text-emerald-600">
            Workspace{" "}
            <span className="font-semibold">{registered.tenantName}</span> dengan
            email <span className="font-semibold">{registered.email}</span> sudah
            siap digunakan.
          </p>
        </div>

        <p className="text-xs leading-5 text-slate-600">
          Paket dipilih: <span className="font-semibold text-slate-800">{registered.planName}</span>.
          Lanjutkan ke halaman pembayaran untuk mengaktifkan paket, atau masuk untuk mulai mencoba.
        </p>

        <Link
          href={`/payment?plan=${encodeURIComponent(registered.plan)}&tenant=${encodeURIComponent(registered.tenantName)}&email=${encodeURIComponent(registered.email)}` as Route}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-500 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-600"
        >
          Lanjut ke pembayaran
          <ArrowRight size={14} />
        </Link>

        <p className="text-center text-[11px] text-slate-500">
          Sudah punya akun?{" "}
          <Link
            href="/login"
            className="font-semibold text-blue-600 hover:text-blue-700"
          >
            Masuk di sini
          </Link>
        </p>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-5"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Nama usaha (full width) */}
        <div>
          <label
            htmlFor="tenantName"
            className="mb-1.5 block text-xs font-medium text-slate-700"
          >
            Nama usaha / workspace
          </label>
          <div className="relative">
            <Store
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              id="tenantName"
              type="text"
              required
              value={values.tenantName}
              onChange={(event) =>
                updateField("tenantName", event.target.value)
              }
              placeholder="Contoh: Kedai Kopi Senja"
              className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3 text-xs text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>

        {/* Nama lengkap & Jenis usaha */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="displayName"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Nama lengkap
            </label>
            <div className="relative">
              <UserRound
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                id="displayName"
                type="text"
                autoComplete="name"
                required
                value={values.displayName}
                onChange={(event) =>
                  updateField("displayName", event.target.value)
                }
                placeholder="Nama pemilik usaha"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-xs text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="businessType"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Jenis usaha
            </label>
            <select
              id="businessType"
              required
              value={values.businessType}
              onChange={(event) =>
                updateField("businessType", event.target.value)
              }
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-700 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
            >
              <option value="">Pilih jenis usaha</option>
              <option value="retail">Retail / Toko</option>
              <option value="food_beverage">Food & Beverage / Kuliner</option>
              <option value="fashion">Fashion</option>
              <option value="service">Jasa</option>
              <option value="beauty">Kecantikan</option>
              <option value="other">Lainnya</option>
            </select>
          </div>
        </div>

        {/* Email (full width) */}
        <div>
          <label
            htmlFor="register-email"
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
              id="register-email"
              type="email"
              autoComplete="email"
              required
              value={values.email}
              onChange={(event) => updateField("email", event.target.value)}
              placeholder="nama@email.com"
              className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3 text-xs text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>

        {/* Password & Nama legal usaha */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="register-password"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Password
            </label>
            <div className="relative">
              <LockKeyhole
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                id="register-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                minLength={8}
                required
                value={values.password}
                onChange={(event) =>
                  updateField("password", event.target.value)
                }
                placeholder="Minimal 8 karakter"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-9 text-xs text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={
                  showPassword ? "Sembunyikan password" : "Tampilkan password"
                }
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
            <p className="mt-1 text-[10px] text-slate-400">
              Minimal 8 karakter.
            </p>
          </div>

          <div>
            <label
              htmlFor="legalName"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Nama legal usaha{" "}
              <span className="font-normal text-slate-400">(Opsional)</span>
            </label>
            <input
              id="legalName"
              type="text"
              value={values.legalName}
              onChange={(event) => updateField("legalName", event.target.value)}
              placeholder="Nama sesuai dokumen usaha"
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>

        <div className="h-px bg-slate-100" />

        {/* Package selection di bagian bawah */}
        <section>
          <div className="mb-2 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-xs font-semibold text-slate-800">
                Pilih paket usaha
              </h3>
              <p className="mt-0.5 text-[10px] text-slate-500">
                Geser untuk melihat paket lainnya.
              </p>
            </div>

            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => scrollPlans("left")}
                aria-label="Paket sebelumnya"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition hover:bg-slate-50"
              >
                <ChevronLeft size={15} />
              </button>
              <button
                type="button"
                onClick={() => scrollPlans("right")}
                aria-label="Paket berikutnya"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition hover:bg-slate-50"
              >
                <ChevronRight size={15} />
              </button>
            </div>
          </div>

          {/* pt-3 agar badge di -top-2.5 tidak terpotong oleh overflow-x-auto */}
          <div
            ref={carouselRef}
            className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2.5 pt-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {plans.map((plan) => {
              const selected = selectedPlan === plan.id;

              return (
                <button
                  type="button"
                  key={plan.id}
                  onClick={() => setSelectedPlan(plan.id)}
                  aria-pressed={selected}
                  className={`relative z-0 w-[245px] shrink-0 snap-start rounded-xl border p-4 text-left transition ${
                    selected
                      ? "z-10 border-blue-500 bg-blue-50/60 ring-2 ring-blue-100"
                      : "border-slate-200 bg-white hover:border-blue-200"
                  }`}
                >
                  {plan.highlighted && (
                    <span className="absolute -top-2.5 right-3 z-20 rounded-full bg-blue-500 px-2.5 py-0.5 text-[9px] font-semibold text-white shadow-xs">
                      Paling dipilih
                    </span>
                  )}

                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-slate-800">
                        {plan.name}
                      </p>
                      <p className="mt-1 text-[10px] leading-4 text-slate-500">
                        {plan.description}
                      </p>
                    </div>

                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                        selected
                          ? "border-blue-500 bg-blue-500 text-white"
                          : "border-slate-300 text-transparent"
                      }`}
                    >
                      <Check size={12} />
                    </span>
                  </div>

                  <div className="mt-3 flex items-baseline gap-1">
                    <span className="text-lg font-bold tracking-tight text-slate-900">
                      {plan.price}
                    </span>
                    <span className="text-[10px] text-slate-500">
                      {plan.period}
                    </span>
                  </div>

                  <div className="my-3 h-px bg-slate-100" />

                  <ul className="space-y-2">
                    {plan.features.map((feature) => (
                      <li
                        key={feature}
                        className="flex items-start gap-2 text-[10px] leading-4 text-slate-600"
                      >
                        <Check
                          size={12}
                          className="mt-0.5 shrink-0 text-blue-600"
                        />
                        {feature}
                      </li>
                    ))}
                  </ul>

                  <p
                    className={`mt-4 rounded-md py-2 text-center text-[10px] font-semibold ${
                      selected
                        ? "bg-blue-500 text-white"
                        : "bg-slate-50 text-slate-600"
                    }`}
                  >
                    {selected ? "Paket dipilih" : "Pilih paket"}
                  </p>
                </button>
              );
            })}
          </div>

          <p className="mt-1 text-[10px] text-slate-400">
            Paket terpilih:{" "}
            <span className="font-semibold text-blue-600">
              {plans.find((plan) => plan.id === selectedPlan)?.name}
            </span>
          </p>
        </section>

        {/* Terms */}
        <label className="flex cursor-pointer items-start gap-2 text-[10px] leading-5 text-slate-500">
          <input
            type="checkbox"
            checked={agree}
            onChange={(event) => setAgree(event.target.checked)}
            className="mt-1 h-3.5 w-3.5 shrink-0 rounded border-slate-300 accent-blue-600"
          />
          <span>
            Dengan melanjutkan, saya menyetujui{" "}
            <a
              href="/login"
              className="font-semibold text-blue-600 hover:underline"
            >
              Syarat dan Ketentuan
            </a>{" "}
            serta{" "}
            <a
              href="/login"
              className="font-semibold text-blue-600 hover:underline"
            >
              Kebijakan Privasi
            </a>{" "}
            Omzetly.
          </span>
        </label>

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
              Creating account...
            </>
          ) : (
            <>
              Create Account
              <ArrowRight size={14} />
            </>
          )}
        </button>
      </form>

      <div className="flex items-center gap-3">
        <div className="h-px flex-1 bg-slate-100" />
        <span className="text-[10px] text-slate-400">Or</span>
        <div className="h-px flex-1 bg-slate-100" />
      </div>

      <button
        type="button"
        onClick={() => setError("Pendaftaran dengan Google belum diaktifkan.")}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 transition hover:bg-slate-50"
      >
        <GoogleIcon />
        Sign up with Google
      </button>

      <p className="text-center text-[11px] text-slate-500">
        Sudah memiliki akun?{" "}
        <Link
          href="/login"
          className="font-semibold text-blue-600 hover:text-blue-700"
        >
          Sign in
        </Link>
      </p>
    </motion.div>
  );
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
