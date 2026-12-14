"use client";

import type { ReactNode } from "react";
import { Badge, Card, CardContent } from "@/components/ui";
import { formatDate, initials } from "@/lib/format";
import { labelFor, statusTone } from "@/lib/modules/display";

type Row = Record<string, unknown>;

function InfoTile({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-white px-4 py-3">
      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{label}</p>
      <div className="mt-1 text-sm font-medium text-slate-800">{value}</div>
    </div>
  );
}

export function TenantProfile({ initial }: { initial: Row }) {
  const profile = initial;

  return (
    <div className="space-y-6">
      <Card className="overflow-hidden">
        <div className="relative border-b border-slate-100 bg-gradient-to-br from-brand-50 via-white to-white px-5 py-6">
          <div className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-brand-100/70 blur-3xl" />
          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-600 text-lg font-semibold text-white shadow-sm">
                {initials(String(profile.name ?? "Omzetly"))}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-semibold text-slate-950">{String(profile.name ?? "—")}</h2>
                  <Badge tone={statusTone(profile.status)}>{labelFor(profile.status)}</Badge>
                </div>
                <p className="mt-1 text-sm text-slate-600">
                  {String(profile.legal_name ?? "Nama legal belum diisi")}
                </p>
                <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-500">
                  <span className="rounded-full bg-white px-2.5 py-1 ring-1 ring-slate-200">{labelFor(profile.business_type)}</span>
                  <span className="rounded-full bg-white px-2.5 py-1 ring-1 ring-slate-200">{String(profile.timezone ?? "Asia/Jakarta")}</span>
                  <span className="rounded-full bg-white px-2.5 py-1 ring-1 ring-slate-200">{String(profile.currency ?? "IDR")}</span>
                </div>
              </div>
            </div>
            <span className="rounded-lg bg-white px-2.5 py-1 font-mono text-[11px] text-slate-400 ring-1 ring-slate-200">
              {String(profile.id ?? "tenant")}
            </span>
          </div>
        </div>

        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <InfoTile label="Email" value={String(profile.email ?? "—")} />
            <InfoTile label="Telepon" value={String(profile.phone ?? "—")} />
            <InfoTile label="NPWP" value={String(profile.tax_id ?? "—")} />
            <InfoTile label="Bergabung" value={profile.joined_at ? formatDate(String(profile.joined_at)) : "—"} />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <InfoTile label="Cabang aktif" value={String(profile.branches_count ?? 0)} />
            <InfoTile label="Anggota tim" value={String(profile.members_count ?? 0)} />
            <InfoTile label="Alamat" value={<span className="font-normal text-slate-600">{String(profile.address ?? "—")}</span>} />
          </div>
          <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
            Profil tenant dikelola oleh pemilik tenant melalui aplikasi kasir. Halaman ini hanya menampilkan data dari backend.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
