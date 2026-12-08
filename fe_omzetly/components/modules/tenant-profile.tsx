"use client";

import { useCallback, useState, type FormEvent, type ReactNode } from "react";
import { Badge, Button, Card, CardContent } from "@/components/ui";
import { formatDate, initials } from "@/lib/format";
import { labelFor, statusTone } from "@/lib/modules/display";
import {
  applyValuesToRow,
  defaultValues,
  validateFields,
  type FormErrors,
  type FormValues,
} from "@/lib/modules/form-utils";
import type { ResourceConfig } from "@/lib/modules/types";
import { ModuleToast, type ModuleToastState } from "./module-toast";
import { ResourceForm } from "./resource-form";

type Row = Record<string, unknown>;

function InfoTile({
  label,
  value,
}: {
  label: string;
  value: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-slate-100 bg-white px-4 py-3">
      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
        {label}
      </p>
      <div className="mt-1 text-sm font-medium text-slate-800">{value}</div>
    </div>
  );
}

export function TenantProfile({
  config,
  initial,
}: {
  config: ResourceConfig;
  initial: Row;
}) {
  const [profile, setProfile] = useState<Row>(initial);
  const [values, setValues] = useState<FormValues>(() =>
    defaultValues(config.fields, initial),
  );
  const [errors, setErrors] = useState<FormErrors>({});
  const [toast, setToast] = useState<ModuleToastState>(null);
  const closeToast = useCallback(() => setToast(null), []);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validateFields(config.fields, values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setToast({ tone: "warning", message: "Lengkapi field wajib sebelum menyimpan profil." });
      return;
    }

    const next = applyValuesToRow(config.fields, values, profile);
    setProfile(next);
    setValues(defaultValues(config.fields, next));
    setToast({
      tone: "success",
      message: "Profil usaha diperbarui di state lokal (dummy). Belum dikirim ke backend.",
    });
  }

  function reset() {
    setValues(defaultValues(config.fields, profile));
    setErrors({});
    setToast({ tone: "info", message: "Form dikembalikan ke data terakhir." });
  }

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
                  <h2 className="text-xl font-semibold text-slate-950">
                    {String(profile.name ?? "—")}
                  </h2>
                  <Badge tone={statusTone(profile.status)}>
                    {labelFor(profile.status)}
                  </Badge>
                </div>
                <p className="mt-1 text-sm text-slate-600">
                  {String(profile.legal_name ?? "Nama legal belum diisi")}
                </p>
                <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-500">
                  <span className="rounded-full bg-white px-2.5 py-1 ring-1 ring-slate-200">
                    {labelFor(profile.business_type)}
                  </span>
                  <span className="rounded-full bg-white px-2.5 py-1 ring-1 ring-slate-200">
                    {String(profile.timezone ?? "Asia/Jakarta")}
                  </span>
                  <span className="rounded-full bg-white px-2.5 py-1 ring-1 ring-slate-200">
                    {String(profile.currency ?? "IDR")}
                  </span>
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
            <InfoTile
              label="Bergabung"
              value={profile.joined_at ? formatDate(String(profile.joined_at)) : "—"}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <InfoTile label="Cabang aktif" value={String(profile.branches_count ?? 0)} />
            <InfoTile label="Anggota tim" value={String(profile.members_count ?? 0)} />
            <InfoTile
              label="Alamat"
              value={<span className="font-normal text-slate-600">{String(profile.address ?? "—")}</span>}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-semibold text-slate-950">Edit profil usaha</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Data kontak di atas hanya tampilan dummy. Field di bawah mengikuti
                  `TenantUpdateRequest` agar mudah disambungkan kembali ke API.
                </p>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                Mode dummy
              </span>
            </div>

            <ResourceForm
              fields={config.fields}
              values={values}
              errors={errors}
              onChange={(name, value) => {
                setValues((current) => ({ ...current, [name]: value }));
                setErrors((current) => {
                  if (!current[name]) return current;
                  const next = { ...current };
                  delete next[name];
                  return next;
                });
              }}
            />

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <p className="text-xs text-slate-500">
                Perubahan hanya tersimpan pada sesi browser ini.
              </p>
              <div className="flex gap-2">
                <Button type="button" variant="secondary" onClick={reset}>
                  Reset
                </Button>
                <Button type="submit">Simpan profil</Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      <ModuleToast toast={toast} onClose={closeToast} />
    </div>
  );
}
