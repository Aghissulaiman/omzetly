"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { readApiErrorMessage } from "@/lib/api/error";
import {
  ArrowRight,
  BriefcaseBusiness,
  Building2,
  ChevronDown,
  CircleDollarSign,
  LoaderCircle,
  MapPin,
  Target,
  UserRound,
  Users,
} from "lucide-react";
import { AuthStepIndicator } from "./step-indicator";

const BUSINESS_TYPES = ["F&B", "Retail", "Jasa", "Fashion", "Lainnya"];
const CURRENCIES = ["IDR", "USD", "SGD", "MYR"];
const EMPLOYEE_SCALES = ["Usaha sendiri", "2–5 orang", ">5 orang"];

export function OnboardingForm() {
  const router = useRouter();

  const [sessionLoading, setSessionLoading] = useState(true);
  const [displayName, setDisplayName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [businessType, setBusinessType] = useState("F&B");
  const [currency, setCurrency] = useState("IDR");
  const [monthlyTarget, setMonthlyTarget] = useState("");
  const [city, setCity] = useState("");
  const [employeeScale, setEmployeeScale] = useState("");
  const [loading, setLoading] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const response = await fetch("/api/auth/session", {
          cache: "no-store",
          credentials: "include",
        });
        const data = (await response.json().catch(() => null)) as {
          authenticated?: boolean;
          user?: {
            displayName?: string;
            tenantName?: string;
            onboardingCompleted?: boolean;
          };
        } | null;

        if (!active) return;
        if (data?.authenticated && data.user) {
          if (data.user.onboardingCompleted) {
            router.replace("/register/subscription");
            return;
          }
          setDisplayName(data.user.displayName ?? "");
          if (data.user.tenantName) setBusinessName(data.user.tenantName);
        } else {
          router.replace("/register");
          return;
        }
      } catch {
        if (active) router.replace("/register");
        return;
      } finally {
        if (active) setSessionLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/onboarding/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: displayName.trim(),
          businessName: businessName.trim(),
          businessType,
          currency,
          monthlyTarget: monthlyTarget || undefined,
          city: city.trim() || undefined,
          employeeScale: employeeScale || undefined,
        }),
      });
      const payload = await response.json().catch(() => ({}));

      if (!response.ok || !payload?.success) {
        throw new Error(
          readApiErrorMessage(payload, "Gagal menyimpan profil usaha."),
        );
      }

      router.push("/register/subscription");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menyimpan profil usaha.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleCancel() {
    if (cancelling) return;

    const confirmed = window.confirm(
      "Batalkan pendaftaran? Akun dan data usaha yang baru dibuat akan dihapus permanen.",
    );
    if (!confirmed) return;

    setError("");
    setCancelling(true);

    try {
      const response = await fetch("/api/onboarding/cancel", {
        method: "POST",
      });
      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          readApiErrorMessage(payload, "Gagal membatalkan pendaftaran."),
        );
      }

      window.location.assign("/login?register=cancelled");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal membatalkan pendaftaran.",
      );
      setCancelling(false);
    }
  }

  if (sessionLoading) {
    return (
      <div className="flex h-40 items-center justify-center gap-2 text-xs text-slate-500">
        <LoaderCircle size={16} className="animate-spin" />
        Memuat data akun...
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-5"
    >
      <AuthStepIndicator step={3} label="Profil usaha" />

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="onboarding-display-name"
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
                id="onboarding-display-name"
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
            <label
              htmlFor="onboarding-business-name"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Nama usaha
            </label>
            <div className="relative">
              <Building2
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                id="onboarding-business-name"
                type="text"
                required
                value={businessName}
                onChange={(event) => setBusinessName(event.target.value)}
                placeholder="Nama usaha Anda"
                className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="onboarding-business-type"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Jenis usaha / kategori
            </label>
            <div className="relative">
              <BriefcaseBusiness
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <select
                id="onboarding-business-type"
                required
                value={businessType}
                onChange={(event) => setBusinessType(event.target.value)}
                className="h-11 w-full appearance-none rounded-lg border border-slate-200 bg-white pl-10 pr-9 text-sm text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
              >
                {BUSINESS_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={15}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="onboarding-currency"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Mata uang utama
            </label>
            <div className="relative">
              <CircleDollarSign
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <select
                id="onboarding-currency"
                value={currency}
                onChange={(event) => setCurrency(event.target.value)}
                className="h-11 w-full appearance-none rounded-lg border border-slate-200 bg-white pl-10 pr-9 text-sm text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
              >
                {CURRENCIES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={15}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="onboarding-target"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Target omzet bulanan{" "}
              <span className="font-normal text-slate-400">(opsional)</span>
            </label>
            <div className="relative">
              <Target
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                id="onboarding-target"
                type="number"
                min="0"
                step="1000"
                value={monthlyTarget}
                onChange={(event) => setMonthlyTarget(event.target.value)}
                placeholder="mis. 50000000"
                className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="onboarding-city"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Kota / lokasi usaha{" "}
              <span className="font-normal text-slate-400">(opsional)</span>
            </label>
            <div className="relative">
              <MapPin
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                id="onboarding-city"
                type="text"
                value={city}
                onChange={(event) => setCity(event.target.value)}
                placeholder="mis. Jakarta (WIB)"
                className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>
        </div>

        <div>
          <label
            htmlFor="onboarding-employee-scale"
            className="mb-1.5 block text-xs font-medium text-slate-700"
          >
            Skala usaha{" "}
            <span className="font-normal text-slate-400">(opsional)</span>
          </label>
          <div className="relative">
            <Users
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <select
              id="onboarding-employee-scale"
              value={employeeScale}
              onChange={(event) => setEmployeeScale(event.target.value)}
              className="h-11 w-full appearance-none rounded-lg border border-slate-200 bg-white pl-10 pr-9 text-sm text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
            >
              <option value="">Pilih skala usaha</option>
              {EMPLOYEE_SCALES.map((scale) => (
                <option key={scale} value={scale}>
                  {scale}
                </option>
              ))}
            </select>
            <ChevronDown
              size={15}
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-100 bg-red-50 px-3 py-2.5 text-xs text-red-600"
          >
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading || cancelling}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-500 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <>
              <LoaderCircle size={15} className="animate-spin" />
              Menyimpan...
            </>
          ) : (
            <>
              Lanjut pilih paket
              <ArrowRight size={14} />
            </>
          )}
        </button>
      </form>

      <div className="space-y-3 border-t border-slate-100 pt-4 text-center text-[11px] text-slate-500">
        <p>
          Ingin masuk dengan akun lain?{" "}
          <a
            href="/login"
            className="font-semibold text-blue-600 hover:text-blue-700"
          >
            Masuk
          </a>
        </p>
        <button
          type="button"
          onClick={() => void handleCancel()}
          disabled={cancelling || loading}
          className="mx-auto block text-slate-400 transition hover:text-rose-600 disabled:opacity-60"
        >
          {cancelling ? "Membatalkan pendaftaran..." : "Batalkan pendaftaran"}
        </button>
      </div>
    </motion.div>
  );
}
