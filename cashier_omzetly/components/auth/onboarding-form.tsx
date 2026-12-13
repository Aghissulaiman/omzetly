"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { supabase } from "@/lib/supabase/client";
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
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

const BUSINESS_TYPES = ["F&B", "Retail", "Jasa", "Fashion", "Lainnya"];
const CURRENCIES = ["IDR", "USD", "SGD", "MYR"];
const EMPLOYEE_SCALES = ["Usaha sendiri", "2–5 orang", ">5 orang"];

export type PendingOnboardingProfile = {
  displayName: string;
  businessName: string;
  businessType: string;
  currency: string;
  monthlyTarget: string;
  city: string;
  employeeScale: string;
};

export const PENDING_ONBOARDING_KEY = "omzetly_pending_onboarding";
const PENDING_REGISTER_KEY = "omzetly_pending_register";

type PendingRegister = { displayName?: string; email?: string };

export function OnboardingForm() {
  const router = useRouter();

  const [mode, setMode] = useState<"loading" | "register" | "authed">("loading");
  const [displayName, setDisplayName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [businessType, setBusinessType] = useState("F&B");
  const [currency, setCurrency] = useState("IDR");
  const [monthlyTarget, setMonthlyTarget] = useState("");
  const [city, setCity] = useState("");
  const [employeeScale, setEmployeeScale] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [cancelOpen, setCancelOpen] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const raw = sessionStorage.getItem(PENDING_REGISTER_KEY);
        if (raw) {
          const pending = JSON.parse(raw) as PendingRegister;
          if (pending?.email) {
            if (!active) return;
            setDisplayName(pending.displayName ?? "");
            const saved = sessionStorage.getItem(PENDING_ONBOARDING_KEY);
            if (saved) {
              const p = JSON.parse(saved) as Partial<PendingOnboardingProfile>;
              if (p.displayName) setDisplayName(p.displayName);
              if (p.businessName) setBusinessName(p.businessName);
              if (p.businessType) setBusinessType(p.businessType);
              if (p.currency) setCurrency(p.currency);
              if (p.monthlyTarget) setMonthlyTarget(p.monthlyTarget);
              if (p.city) setCity(p.city);
              if (p.employeeScale) setEmployeeScale(p.employeeScale);
            }
            setMode("register");
            return;
          }
        }

        // Mode authed (mis. Google OAuth / flow lama)
        const res = await fetch("/api/auth/session", { cache: "no-store", credentials: "include" });
        const data = await res.json().catch(() => null);
        if (!active) return;
        if (data?.authenticated && data.user) {
          if (data.user.onboardingCompleted) { router.replace("/register/subscription"); return; }
          setDisplayName(data.user.displayName ?? "");
          if (data.user.tenantName) setBusinessName(data.user.tenantName);
          setMode("authed");
          return;
        }

        router.replace("/register");
      } catch {
        if (active) router.replace("/register");
      }
    }
    void load();
    return () => { active = false; };
  }, [router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!displayName.trim()) return setError("Nama lengkap wajib diisi.");
    if (!businessName.trim()) return setError("Nama usaha wajib diisi.");

    const profile: PendingOnboardingProfile = {
      displayName: displayName.trim(),
      businessName: businessName.trim(),
      businessType,
      currency,
      monthlyTarget,
      city: city.trim(),
      employeeScale,
    };

    if (mode === "register") {
      sessionStorage.setItem(PENDING_ONBOARDING_KEY, JSON.stringify(profile));
      router.push("/register/subscription");
      return;
    }

    // Authed: simpan ke backend
    setLoading(true);
    try {
      const response = await fetch("/api/onboarding/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: profile.displayName,
          businessName: profile.businessName,
          businessType: profile.businessType,
          currency: profile.currency,
          monthlyTarget: profile.monthlyTarget || undefined,
          city: profile.city || undefined,
          employeeScale: profile.employeeScale || undefined,
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload?.success) {
        throw new Error(readApiErrorMessage(payload, "Gagal menyimpan profil usaha."));
      }
      router.push("/register/subscription");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan profil usaha.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCancel() {
    if (mode === "register") {
      sessionStorage.removeItem(PENDING_REGISTER_KEY);
      sessionStorage.removeItem(PENDING_ONBOARDING_KEY);
      sessionStorage.removeItem("omzetly_pending_plan");
      await supabase.auth.signOut().catch(() => undefined);
      window.location.assign("/login?register=cancelled");
      return;
    }
    // authed cancel
    await fetch("/api/onboarding/cancel", { method: "POST" }).catch(() => undefined);
    window.location.assign("/login?register=cancelled");
  }

  if (mode === "loading") {
    return (
      <div className="flex h-40 items-center justify-center gap-2 text-xs text-slate-500">
        <LoaderCircle size={16} className="animate-spin" />
        Memuat data...
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="space-y-5">
      <AuthStepIndicator step={2} label="Profil usaha" />

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="onboarding-display-name" className="mb-1.5 block text-xs font-medium text-slate-700">Nama lengkap</label>
            <div className="relative">
              <UserRound size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input id="onboarding-display-name" type="text" autoComplete="name" required value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Nama lengkap Anda" className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100" />
            </div>
          </div>
          <div>
            <label htmlFor="onboarding-business-name" className="mb-1.5 block text-xs font-medium text-slate-700">Nama usaha</label>
            <div className="relative">
              <Building2 size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input id="onboarding-business-name" type="text" required value={businessName} onChange={(e) => setBusinessName(e.target.value)} placeholder="Nama usaha Anda" className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="onboarding-business-type" className="mb-1.5 block text-xs font-medium text-slate-700">Jenis usaha / kategori</label>
            <div className="relative">
              <BriefcaseBusiness size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <select id="onboarding-business-type" required value={businessType} onChange={(e) => setBusinessType(e.target.value)} className="h-11 w-full appearance-none rounded-lg border border-slate-200 bg-white pl-10 pr-9 text-sm text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100">
                {BUSINESS_TYPES.map((type) => (<option key={type} value={type}>{type}</option>))}
              </select>
              <ChevronDown size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
            </div>
          </div>
          <div>
            <label htmlFor="onboarding-currency" className="mb-1.5 block text-xs font-medium text-slate-700">Mata uang utama</label>
            <div className="relative">
              <CircleDollarSign size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <select id="onboarding-currency" value={currency} onChange={(e) => setCurrency(e.target.value)} className="h-11 w-full appearance-none rounded-lg border border-slate-200 bg-white pl-10 pr-9 text-sm text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100">
                {CURRENCIES.map((item) => (<option key={item} value={item}>{item}</option>))}
              </select>
              <ChevronDown size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="onboarding-target" className="mb-1.5 block text-xs font-medium text-slate-700">Target omzet bulanan <span className="font-normal text-slate-400">(opsional)</span></label>
            <div className="relative">
              <Target size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input id="onboarding-target" type="number" min="0" step="1000" value={monthlyTarget} onChange={(e) => setMonthlyTarget(e.target.value)} placeholder="mis. 50000000" className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100" />
            </div>
          </div>
          <div>
            <label htmlFor="onboarding-city" className="mb-1.5 block text-xs font-medium text-slate-700">Kota / lokasi usaha <span className="font-normal text-slate-400">(opsional)</span></label>
            <div className="relative">
              <MapPin size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input id="onboarding-city" type="text" value={city} onChange={(e) => setCity(e.target.value)} placeholder="mis. Jakarta (WIB)" className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100" />
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="onboarding-employee-scale" className="mb-1.5 block text-xs font-medium text-slate-700">Skala usaha <span className="font-normal text-slate-400">(opsional)</span></label>
          <div className="relative">
            <Users size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <select id="onboarding-employee-scale" value={employeeScale} onChange={(e) => setEmployeeScale(e.target.value)} className="h-11 w-full appearance-none rounded-lg border border-slate-200 bg-white pl-10 pr-9 text-sm text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100">
              <option value="">Pilih skala usaha</option>
              {EMPLOYEE_SCALES.map((scale) => (<option key={scale} value={scale}>{scale}</option>))}
            </select>
            <ChevronDown size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
          </div>
        </div>

        {error && <div role="alert" className="rounded-lg border border-red-100 bg-red-50 px-3 py-2.5 text-xs text-red-600">{error}</div>}

        <button type="submit" disabled={loading} className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-500 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-600 disabled:opacity-60">
          {loading ? (<><LoaderCircle size={15} className="animate-spin" />Menyimpan...</>) : (<>Lanjut pilih paket<ArrowRight size={14} /></>)}
        </button>
      </form>

      <div className="space-y-3 border-t border-slate-100 pt-4 text-center text-[11px] text-slate-500">
        <p>Ingin masuk dengan akun lain? <a href="/login" className="font-semibold text-blue-600 hover:text-blue-700">Masuk</a></p>
        <button type="button" onClick={() => setCancelOpen(true)} className="mx-auto block text-slate-400 transition hover:text-rose-600">Batalkan pendaftaran</button>
      </div>

      <ConfirmDialog
        open={cancelOpen}
        title="Batalkan pendaftaran?"
        description="Data yang sudah diisi akan dihapus dan Anda kembali ke halaman masuk."
        confirmLabel="Ya, batalkan"
        onConfirm={() => {
          setCancelOpen(false);
          void handleCancel();
        }}
        onCancel={() => setCancelOpen(false)}
      />
    </motion.div>
  );
}
