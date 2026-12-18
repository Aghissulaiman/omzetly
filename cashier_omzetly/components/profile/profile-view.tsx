"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Building2, CreditCard, Mail, MapPin, UserRound } from "lucide-react";
import {
  Badge,
  ButtonLink,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Skeleton,
} from "@/components/ui";
import { apiGet } from "@/lib/api/browser";
import { initials, roleLabel } from "@/lib/format";
import { ReviewCard } from "./review-card";

type SessionUser = {
  displayName: string;
  tenantName: string;
  role: string;
  email?: string;
};

type SessionState =
  | { status: "loading" }
  | { status: "anonymous" }
  | { status: "authenticated"; user: SessionUser };

type TenantRow = {
  id?: string;
  name?: string;
  legal_name?: string | null;
  business_type?: string | null;
  timezone?: string | null;
  currency?: string | null;
  status?: string | null;
  plan_tier?: string | null;
};

const BUSINESS_TYPE_LABEL: Record<string, string> = {
  restaurant: "Restoran",
  cafe: "Kafe / Coffee shop",
  bakery: "Bakery",
  retail: "Retail / Toko",
  catering: "Katering",
  other: "Lainnya",
};

function businessTypeLabel(value?: string | null) {
  if (!value) return "Belum diatur";
  return BUSINESS_TYPE_LABEL[value] ?? value;
}

function statusTone(status?: string | null) {
  if (!status) return "neutral" as const;
  const normalized = status.toLowerCase();
  if (["active", "aktif", "verified"].includes(normalized)) return "success" as const;
  if (["pending", "invited", "trial"].includes(normalized)) return "warning" as const;
  if (["inactive", "suspended", "blocked"].includes(normalized)) return "danger" as const;
  return "neutral" as const;
}

function InfoRow({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
      <span className="mt-0.5 text-slate-400">{icon}</span>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
          {label}
        </p>
        <p className="mt-0.5 truncate text-sm font-medium text-slate-900">{value}</p>
      </div>
    </div>
  );
}

export function ProfileView() {
  const [session, setSession] = useState<SessionState>({ status: "loading" });
  const [tenant, setTenant] = useState<TenantRow | null>(null);
  const [loadingTenant, setLoadingTenant] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadSession() {
      try {
        const res = await fetch("/api/auth/session", {
          credentials: "include",
          cache: "no-store",
        });
        const data = (await res.json().catch(() => null)) as {
          authenticated?: boolean;
          user?: SessionUser;
        } | null;

        if (!active) return;
        if (res.ok && data?.authenticated && data.user) {
          setSession({ status: "authenticated", user: data.user });
        } else {
          setSession({ status: "anonymous" });
        }
      } catch {
        if (active) setSession({ status: "anonymous" });
      }
    }

    async function loadTenant() {
      try {
        const envelope = await apiGet<TenantRow>("/tenants/me");
        if (active) setTenant(envelope.data);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Gagal memuat profil usaha.",
          );
        }
      } finally {
        if (active) setLoadingTenant(false);
      }
    }

    void loadSession();
    void loadTenant();
    return () => {
      active = false;
    };
  }, []);

  const user = session.status === "authenticated" ? session.user : null;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
            Profil
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
            Profil pengguna &amp; usaha
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            Lihat ringkasan akun yang sedang masuk dan profil usaha yang terhubung.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href="/settings" variant="secondary" size="sm">
            Buka pengaturan
          </ButtonLink>
          <ButtonLink href="/home" size="sm">
            Kembali ke kasir
          </ButtonLink>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {error}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="overflow-hidden">
          <div className="relative border-b border-slate-100 bg-gradient-to-br from-brand-50 via-white to-white px-5 py-6">
            <div className="flex items-start gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-600 text-lg font-semibold text-white shadow-sm">
                {session.status === "loading" ? (
                  <UserRound className="h-6 w-6" aria-hidden="true" />
                ) : (
                  initials(user?.displayName || "Omzetly")
                )}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate text-xl font-semibold text-slate-950">
                    {session.status === "loading"
                      ? "Memuat profil..."
                      : user?.displayName || "Belum masuk"}
                  </h2>
                  {user ? <Badge tone="info">{roleLabel(user.role)}</Badge> : null}
                </div>
                <p className="mt-1 truncate text-sm text-slate-600">
                  {user?.email || "Email belum tersedia"}
                </p>
                <p className="mt-0.5 truncate text-xs text-slate-500">
                  {user?.tenantName || "—"}
                </p>
              </div>
            </div>
          </div>
          <CardContent className="space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Profil pengguna
            </p>
            {session.status === "loading" ? (
              <div className="space-y-2">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            ) : user ? (
              <div className="grid gap-3">
                <InfoRow
                  icon={<UserRound className="h-4 w-4" aria-hidden="true" />}
                  label="Nama tampilan"
                  value={user.displayName}
                />
                <InfoRow
                  icon={<Mail className="h-4 w-4" aria-hidden="true" />}
                  label="Email"
                  value={user.email || "Belum tersedia"}
                />
                <InfoRow
                  icon={<CreditCard className="h-4 w-4" aria-hidden="true" />}
                  label="Peran"
                  value={roleLabel(user.role)}
                />
              </div>
            ) : (
              <p className="text-sm text-slate-500">
                Sesi tidak ditemukan. Silakan masuk kembali.
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader className="border-b border-slate-100 bg-slate-50/70">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <CardTitle className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-slate-500" aria-hidden="true" />
                  Profil usaha
                </CardTitle>
                <CardDescription>
                  Informasi tenant yang dipakai pada struk dan laporan.
                </CardDescription>
              </div>
              {tenant?.status ? (
                <Badge tone={statusTone(tenant.status)}>{tenant.status}</Badge>
              ) : null}
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {loadingTenant ? (
              <div className="space-y-2">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            ) : (
              <div className="grid gap-3">
                <InfoRow
                  icon={<Building2 className="h-4 w-4" aria-hidden="true" />}
                  label="Nama usaha"
                  value={tenant?.name || "—"}
                />
                <InfoRow
                  icon={<CreditCard className="h-4 w-4" aria-hidden="true" />}
                  label="Nama legal"
                  value={tenant?.legal_name || "Belum diatur"}
                />
                <InfoRow
                  icon={<MapPin className="h-4 w-4" aria-hidden="true" />}
                  label="Jenis usaha"
                  value={businessTypeLabel(tenant?.business_type)}
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <InfoRow
                    icon={<MapPin className="h-4 w-4" aria-hidden="true" />}
                    label="Zona waktu"
                    value={tenant?.timezone || "Asia/Jakarta"}
                  />
                  <InfoRow
                    icon={<CreditCard className="h-4 w-4" aria-hidden="true" />}
                    label="Mata uang"
                    value={tenant?.currency || "IDR"}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      Paket fitur
                    </p>
                    <p className="mt-0.5 text-sm font-semibold uppercase text-slate-900">
                      {tenant?.plan_tier || "lite"}
                    </p>
                  </div>
                  <ButtonLink href="/subscription/detail" variant="secondary" size="sm">
                    Upgrade / perpanjang
                  </ButtonLink>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="border-brand-200 bg-gradient-to-r from-brand-50/70 to-white">
        <CardHeader className="border-b border-brand-100">
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-brand-600" aria-hidden="true" />
            Keanggotaan &amp; langganan
          </CardTitle>
          <CardDescription>
            Lihat paket yang aktif, upgrade, atau perpanjang masa berlaku
            langganan kasir Anda.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Paket saat ini
            </p>
            <p className="mt-0.5 text-sm font-semibold uppercase text-slate-900">
              {tenant?.plan_tier || "lite"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <ButtonLink href="/subscription" variant="secondary" size="sm">
              Lihat keanggotaan
            </ButtonLink>
            <ButtonLink href="/subscription/detail" size="sm">
              Upgrade / perpanjang
            </ButtonLink>
          </div>
        </CardContent>
      </Card>

      {user ? <ReviewCard /> : null}

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
          <p className="text-xs leading-5 text-slate-500">
            Ingin mengubah nama usaha, tema, atau pengaturan kasir? Semua ada di
            halaman pengaturan.
          </p>
          <ButtonLink href="/settings" size="sm">
            Buka pengaturan
          </ButtonLink>
        </CardContent>
      </Card>
    </div>
  );
}
