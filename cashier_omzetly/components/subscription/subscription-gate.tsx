"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { Check, Crown, LoaderCircle, LogOut, Sparkles, XCircle } from "lucide-react";
import { formatCurrency } from "@/lib/format";

type Plan = {
  id: string;
  name: string;
  description?: string | null;
  priceMonthly: number;
  durationDays: number;
  features: string[];
  isFeatured?: boolean;
};

type LoadState =
  | { kind: "loading" }
  | { kind: "ready"; plans: Plan[] }
  | { kind: "error"; message: string };

function planPrice(plan: Plan): string {
  return plan.priceMonthly <= 0 ? "Gratis" : formatCurrency(plan.priceMonthly);
}

export function SubscriptionGate() {
  const pathname = usePathname();
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [selectedId, setSelectedId] = useState<string>("");

  // Halaman detail pembayaran harus tetap bisa diakses.
  const bypass = pathname?.startsWith("/subscription/detail");

  useEffect(() => {
    if (bypass) return;
    let active = true;
    async function load() {
      try {
        const res = await fetch("/api/backend/subscriptions/plans/for-me", {
          cache: "no-store",
          credentials: "include",
        });
        const payload = await res.json().catch(() => ({}));
        const list: Plan[] = Array.isArray(payload?.data)
          ? payload.data
          : Array.isArray(payload)
            ? payload
            : [];
        if (!active) return;
        setState({ kind: "ready", plans: list });
        const featured = list.find((p) => p.isFeatured) ?? list[0];
        setSelectedId(featured?.id ?? "");
      } catch (err) {
        if (!active) return;
        setState({
          kind: "error",
          message: err instanceof Error ? err.message : "Gagal memuat paket langganan.",
        });
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [bypass]);

  const selectedPlan = useMemo(() => {
    if (state.kind !== "ready") return null;
    return state.plans.find((p) => p.id === selectedId) ?? null;
  }, [state, selectedId]);

  if (bypass) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 px-4 py-6 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Pilih paket langganan"
        className="relative flex max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <div className="border-b border-slate-100 bg-gradient-to-r from-blue-50 via-white to-amber-50 px-4 py-5 sm:px-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-blue-700">
                <Crown size={12} />
                Langganan diperlukan
              </span>
              <h2 className="mt-3 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                Pilih paket untuk mulai menggunakan Omzetly
              </h2>
              <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
                Akun Anda sudah berhasil masuk. Untuk mengakses kasir dan fitur lainnya, pilih paket langganan terlebih dahulu.
              </p>
            </div>
            <a
              href="/api/auth/logout?next=/login"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-800 sm:w-auto"
            >
              <LogOut size={13} />
              Keluar
            </a>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-7">
          {state.kind === "loading" ? (
            <div className="flex min-h-56 flex-col items-center justify-center gap-3 text-slate-500">
              <LoaderCircle size={24} className="animate-spin text-blue-500" />
              <p className="text-sm">Memuat paket langganan...</p>
            </div>
          ) : state.kind === "error" ? (
            <div className="flex min-h-56 flex-col items-center justify-center gap-3 text-center">
              <XCircle size={28} className="text-rose-500" />
              <div>
                <p className="text-sm font-semibold text-slate-800">Gagal memuat paket</p>
                <p className="mt-1 text-xs text-slate-500">{state.message}</p>
              </div>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Coba lagi
              </button>
            </div>
          ) : state.plans.length === 0 ? (
            <div className="flex min-h-56 flex-col items-center justify-center gap-2 text-center">
              <p className="text-sm font-semibold text-slate-800">Belum ada paket langganan tersedia</p>
              <p className="text-xs text-slate-500">Hubungi admin Omzetly untuk mengaktifkan paket.</p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {state.plans.map((plan) => {
                const selected = plan.id === selectedId;
                const featured = Boolean(plan.isFeatured);
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setSelectedId(plan.id)}
                    className={[
                      "relative flex h-full flex-col rounded-2xl border p-5 text-left transition",
                      selected
                        ? "border-blue-400 bg-blue-50/40 ring-2 ring-blue-100 shadow-sm"
                        : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm",
                    ].join(" ")}
                  >
                    {featured ? (
                      <span className="absolute right-4 top-4 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-amber-700">
                        <Sparkles size={9} />
                        Populer
                      </span>
                    ) : null}

                    <div className="flex items-start gap-3 pr-16">
                      <span
                        className={[
                          "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border",
                          selected
                            ? "border-blue-500 bg-blue-500 text-white"
                            : "border-slate-300 bg-white text-transparent",
                        ].join(" ")}
                        aria-hidden="true"
                      >
                        <Check size={11} strokeWidth={3} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-base font-semibold text-slate-900">{plan.name}</p>
                        {plan.description ? (
                          <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{plan.description}</p>
                        ) : null}
                      </div>
                    </div>

                    <div className="mt-4 flex items-baseline gap-1">
                      <span className="text-2xl font-bold tracking-tight text-slate-900">{planPrice(plan)}</span>
                      <span className="text-xs text-slate-500">/ {plan.durationDays} hari</span>
                    </div>

                    <ul className="mt-4 space-y-2">
                      {(plan.features?.length ? plan.features : ["Akses fitur kasir Omzetly"]).slice(0, 6).map((feature) => (
                        <li key={feature} className="flex items-start gap-2 text-[11px] text-slate-600">
                          <Check size={13} className="mt-0.5 shrink-0 text-emerald-500" />
                          <span>{feature}</span>
                        </li>
                      ))}
                      {plan.features && plan.features.length > 6 ? (
                        <li className="pl-5 text-[10px] text-slate-400">+{plan.features.length - 6} fitur lainnya</li>
                      ) : null}
                    </ul>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="border-t border-slate-100 bg-slate-50/80 px-6 py-4 sm:px-7">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[11px] text-slate-500">
              {selectedPlan ? (
                <>
                  Paket dipilih: <span className="font-semibold text-slate-700">{selectedPlan.name}</span>
                </>
              ) : (
                "Pilih salah satu paket untuk melanjutkan."
              )}
            </p>
            <button
              type="button"
              disabled={!selectedPlan || state.kind !== "ready"}
              onClick={() => {
                if (!selectedPlan) return;
                window.location.assign(`/subscription/detail?planId=${encodeURIComponent(selectedPlan.id)}`);
              }}
              className="inline-flex h-11 items-center justify-center rounded-lg bg-blue-500 px-5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Lanjut ke detail pembayaran
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
