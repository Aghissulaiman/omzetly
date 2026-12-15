"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { AlertCircle, ArrowRight, Check, LoaderCircle, LockKeyhole, RefreshCw, Sparkles, Timer } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { formatCurrency } from "@/lib/format";
import { AuthStepIndicator } from "./step-indicator";

type Plan = { id: string; name: string; description?: string | null; priceMonthly: number; durationDays: number; features: string[]; isFeatured?: boolean };
type PendingRegister = { displayName: string; email: string; phone: string; password: string };
type PendingProfile = { displayName: string; businessName: string; businessType: string; currency: string; monthlyTarget: string; city: string; employeeScale: string };
type CurrentSub = { active?: boolean; status?: string; pending?: boolean; orderId?: string | null; redirectUrl?: string | null; plan?: { name?: string } | null; priceAmount?: number | null };

const PENDING_REGISTER_KEY = "omzetly_pending_register";
const PENDING_ONBOARDING_KEY = "omzetly_pending_onboarding";
const PENDING_PLAN_KEY = "omzetly_pending_plan";

function planPrice(plan: Plan): string {
  return plan.priceMonthly <= 0 ? "Gratis" : formatCurrency(plan.priceMonthly);
}

function toIndonesianAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("user already registered") || m.includes("already been registered")) {
    return "Email sudah terdaftar. Silakan masuk.";
  }
  if (m.includes("password")) return "Password tidak memenuhi syarat (minimal 8 karakter).";
  if (m.includes("invalid email")) return "Format email tidak valid.";
  if (m.includes("rate limit") || m.includes("too many")) return "Terlalu banyak percobaan. Coba lagi sebentar.";
  return message || "Terjadi kesalahan. Silakan coba lagi.";
}

export function SubscriptionForm() {
  const router = useRouter();
  const [mode, setMode] = useState<"loading" | "register" | "authed">("loading");
  const [plans, setPlans] = useState<Plan[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [current, setCurrent] = useState<CurrentSub | null>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const pendingRaw = sessionStorage.getItem(PENDING_REGISTER_KEY);
        const pendingProfileRaw = sessionStorage.getItem(PENDING_ONBOARDING_KEY);
        const isRegisterFlow = !!(pendingRaw && pendingProfileRaw);

        if (isRegisterFlow) {
          const res = await fetch("/api/public/plans", { cache: "no-store" });
          const payload = await res.json().catch(() => ({}));
          const list: Plan[] = Array.isArray(payload?.data) ? payload.data : Array.isArray(payload) ? payload : [];
          if (!active) return;
          setPlans(list);
          const saved = sessionStorage.getItem(PENDING_PLAN_KEY);
          const def = list.find((p) => p.id === saved) || list.find((p) => p.isFeatured) || list[0];
          setSelectedId(def?.id ?? "");
          setMode("register");
          return;
        }

        // Mode normal (user sudah login, belum langganan)
        const sessionRes = await fetch("/api/auth/session", { cache: "no-store", credentials: "include" });
        const session = await sessionRes.json().catch(() => null);
        if (!active) return;
        if (!session?.authenticated) { router.replace("/register"); return; }
        if (session.user?.onboardingCompleted === false) { router.replace("/register/onboarding"); return; }

        const [planRes, curRes] = await Promise.all([
          fetch("/api/backend/subscriptions/plans", { cache: "no-store", credentials: "include" }),
          fetch("/api/backend/subscriptions/current", { cache: "no-store", credentials: "include" }),
        ]);
        const planPayload = await planRes.json().catch(() => ({}));
        const curPayload = await curRes.json().catch(() => ({}));
        const list: Plan[] = Array.isArray(planPayload?.data) ? planPayload.data : Array.isArray(planPayload) ? planPayload : [];
        const currentData = (curPayload?.data ?? curPayload) as CurrentSub;
        if (!active) return;
        if (currentData?.active) { router.replace("/home"); return; }
        setCurrent(currentData);
        setPlans(list);
        const def = list.find((p) => p.isFeatured) || list[0];
        setSelectedId(def?.id ?? "");
        setMode("authed");

        // Jika ada pembayaran pending, coba sinkronkan status sekali (webhook bisa terlambat)
        if (currentData?.pending && currentData?.orderId) {
          try {
            const st = await fetch("/api/backend/subscriptions/checkout/status", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              credentials: "include",
              body: JSON.stringify({ orderId: currentData.orderId }),
            });
            const stPayload = await st.json().catch(() => ({}));
            const stData = (stPayload?.data ?? stPayload) as CurrentSub;
            if (!active) return;
            if (stData?.active) { window.location.assign("/login?paid=1"); return; }
            setCurrent(stData);
          } catch { /* abaikan, user bisa cek manual */ }
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Gagal memuat paket langganan.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [router]);

  async function handleFinalizeRegistration() {
    if (!selectedId || submitting) return;
    setError(""); setNotice("");
    const regRaw = sessionStorage.getItem(PENDING_REGISTER_KEY);
    const profRaw = sessionStorage.getItem(PENDING_ONBOARDING_KEY);
    if (!regRaw || !profRaw) { setError("Data pendaftaran tidak ditemukan. Silakan ulangi dari awal."); return; }
    const account = JSON.parse(regRaw) as PendingRegister;
    const profile = JSON.parse(profRaw) as PendingProfile;

    try {
      setSubmitting(true);
      sessionStorage.setItem(PENDING_PLAN_KEY, selectedId);

      // 1) Daftarkan akun ke Supabase Auth
      const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
        email: account.email,
        password: account.password,
        options: { data: { display_name: account.displayName, phone: account.phone } },
      });
      if (signUpError) {
        const msg = signUpError.message.toLowerCase();
        const already = msg.includes("already registered") || msg.includes("already been registered");
        if (!already) throw new Error(toIndonesianAuthError(signUpError.message));
        // Jika sudah terdaftar di Supabase, lanjut simpan/finalisasi ke backend.
      }

      // 2) Simpan profil + pilihan paket ke backend DB
      const res = await fetch("/api/auth/register/finalize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          account: {
            displayName: account.displayName,
            email: account.email,
            phone: account.phone,
            password: account.password,
          },
          profile: {
            displayName: profile.displayName,
            businessName: profile.businessName,
            businessType: profile.businessType,
            currency: profile.currency,
            monthlyTarget: profile.monthlyTarget || undefined,
            city: profile.city || undefined,
            employeeScale: profile.employeeScale || undefined,
          },
          selectedPlanId: selectedId,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(payload?.error?.message || "Gagal menyimpan pendaftaran. Silakan coba lagi.");
      }

      // 3) Pastikan tidak ada sesi Supabase aktif, lalu arahkan ke login
      if (signUpData?.session) {
        await supabase.auth.signOut();
      } else {
        await supabase.auth.signOut().catch(() => undefined);
      }

      sessionStorage.removeItem(PENDING_REGISTER_KEY);
      sessionStorage.removeItem(PENDING_ONBOARDING_KEY);
      // simpan pilihan paket untuk dipakai setelah login
      localStorage.setItem(PENDING_PLAN_KEY, selectedId);

      const q = new URLSearchParams({ email: account.email, registered: "1" });
      window.location.assign(`/login?${q.toString()}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyelesaikan pendaftaran.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCheckoutAuthed() {
    if (!selectedId || submitting) return;
    setError(""); setNotice("");
    try {
      setSubmitting(true);
      const res = await fetch("/api/backend/subscriptions/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          planId: selectedId,
          returnTo: `${window.location.pathname}${window.location.search}`,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      const data = payload?.data ?? payload;
      if (!res.ok) throw new Error(payload?.error?.message || "Gagal membuat pembayaran.");
      if (data?.active) { window.location.assign("/login?paid=1"); return; }
      if (data?.redirectUrl) { window.location.assign(data.redirectUrl); return; }
      setNotice("Tautan pembayaran tidak tersedia. Silakan coba lagi.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memproses langganan.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCheckStatus() {
    const orderId = current?.orderId;
    if (!orderId || checking) return;
    setChecking(true); setError(""); setNotice("");
    try {
      const res = await fetch("/api/backend/subscriptions/checkout/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ orderId }),
      });
      const payload = await res.json().catch(() => ({}));
      const data = (payload?.data ?? payload) as CurrentSub;
      if (!res.ok) throw new Error(payload?.error?.message || "Gagal memeriksa status pembayaran.");
      setCurrent(data);
      if (data?.active) { window.location.assign("/login?paid=1"); return; }
      if (data?.status === "pending") setNotice("Pembayaran belum terkonfirmasi. Jika sudah bayar, tunggu sebentar lalu cek lagi.");
      else setNotice("Status pembayaran diperbarui. Silakan lanjutkan sesuai status terbaru.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memeriksa status pembayaran.");
    } finally {
      setChecking(false);
    }
  }

  if (loading || mode === "loading") {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
        <AuthStepIndicator step={3} label="Langganan" />
        <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-slate-400">
          <LoaderCircle size={24} className="animate-spin" />
          <p className="text-xs">Memuat paket langganan...</p>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
      <AuthStepIndicator step={3} label="Langganan" />

      <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-4">
        <p className="text-xs font-semibold text-slate-800">Pilih paket langganan</p>
        <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
          {mode === "register"
            ? "Pilih paket yang sesuai. Akun akan didaftarkan setelah langkah ini, lalu Anda masuk menggunakan kode OTP email."
            : "Pilih paket untuk mulai memakai kasir Omzetly. Pembayaran diproses aman melalui Midtrans."}
        </p>
      </div>

      {mode === "authed" && current?.pending && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
          <div className="flex items-start gap-3">
            <Timer size={18} className="mt-0.5 shrink-0 text-amber-600" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-800">Pembayaran menunggu konfirmasi</p>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                {current.plan?.name ?? "Paket langganan"}{current.priceAmount != null ? ` · ${formatCurrency(current.priceAmount)}` : ""}
              </p>
              {current.orderId && <p className="mt-1 break-all text-[10px] text-slate-400">No. transaksi: {current.orderId}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                {current.redirectUrl && (
                  <button type="button" onClick={() => window.location.assign(current.redirectUrl!)} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-500 px-3 text-[11px] font-semibold text-white hover:bg-blue-600">
                    Lanjutkan pembayaran
                  </button>
                )}
                <button type="button" onClick={() => void handleCheckStatus()} disabled={checking} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[11px] font-semibold text-slate-600 hover:border-slate-300 disabled:opacity-60">
                  <RefreshCw size={13} className={checking ? "animate-spin" : undefined} />
                  {checking ? "Mengecek..." : "Sudah bayar? Cek status"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {plans.length === 0 && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-3 text-[11px] text-amber-700">
            Belum ada paket langganan yang aktif. Hubungi admin Omzetly.
          </div>
        )}
        {plans.map((plan) => {
          const selected = plan.id === selectedId;
          return (
            <label key={plan.id} className={`block cursor-pointer rounded-xl border p-4 transition ${selected ? "border-blue-400 bg-blue-50/40 ring-2 ring-blue-100" : "border-slate-200 bg-white hover:border-slate-300"}`}>
              <div className="flex items-start gap-3">
                <span className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${selected ? "border-blue-500 bg-blue-500 text-white" : "border-slate-300 bg-white"}`}>
                  {selected && <Check size={10} strokeWidth={3} />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-slate-900">{plan.name}</p>
                    {plan.isFeatured && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-amber-700">
                        <Sparkles size={9} />Populer
                      </span>
                    )}
                  </div>
                  {plan.description && <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{plan.description}</p>}
                  <div className="mt-2 flex flex-wrap items-baseline gap-1">
                    <span className="text-lg font-bold text-slate-900">{planPrice(plan)}</span>
                    <span className="text-[11px] text-slate-500">/ {plan.durationDays} hari</span>
                  </div>
                  {plan.features?.length > 0 && (
                    <ul className="mt-2 space-y-1">
                      {plan.features.slice(0, 6).map((feature) => (
                        <li key={feature} className="flex items-start gap-1.5 text-[11px] text-slate-600">
                          <Check size={12} className="mt-0.5 shrink-0 text-emerald-500" />{feature}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
              <input type="radio" name="subscription-plan" value={plan.id} checked={selected} onChange={() => setSelectedId(plan.id)} className="sr-only" />
            </label>
          );
        })}
      </div>

      {error && (
        <div role="alert" className="flex gap-2 rounded-lg border border-red-100 bg-red-50 px-3 py-2.5 text-[11px] text-red-600">
          <AlertCircle size={14} className="mt-0.5 shrink-0" /><p>{error}</p>
        </div>
      )}
      {notice && <div className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-2.5 text-[11px] text-blue-700">{notice}</div>}

      {plans.length > 0 && !(mode === "authed" && current?.pending) && (
        <button
          type="button"
          onClick={() => void (mode === "register" ? handleFinalizeRegistration() : handleCheckoutAuthed())}
          disabled={!selectedId || submitting}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-500 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? (
            <><LoaderCircle size={15} className="animate-spin" />{mode === "register" ? "Mendaftarkan akun..." : "Menyiapkan pembayaran..."}</>
          ) : mode === "register" ? (
            <>Selesaikan pendaftaran<ArrowRight size={14} /></>
          ) : (
            <><LockKeyhole size={14} />Bayar & aktifkan langganan<ArrowRight size={14} /></>
          )}
        </button>
      )}

      {mode === "register" && (
        <p className="text-center text-[11px] text-slate-500">
          Setelah daftar, Anda akan diminta masuk dan verifikasi kode OTP melalui email.
        </p>
      )}
    </motion.div>
  );
}
