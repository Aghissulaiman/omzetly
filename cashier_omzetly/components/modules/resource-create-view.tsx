"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import {
  Button,
  ButtonLink,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui";
import { apiList, apiRequest, proxyPath } from "@/lib/api/proxy";
import { resources } from "@/lib/modules/registry";
import type { ResourceField } from "@/lib/modules/types";
import { ResourceForm, type FormValues } from "./resource-form";
import { buildPayload, defaultValues, relationLabel } from "./resource-manager";

type RelationMap = Record<
  string,
  Array<{
    value: string;
    label: string;
    meta?: { baseUnitId?: string; unitSymbol?: string };
  }>
>;

function relationPaths(fields: ResourceField[]) {
  const paths = new Set<string>();
  for (const field of fields) {
    if (field.type === "relation" && field.relationPath) {
      paths.add(field.relationPath);
    }
    for (const item of field.itemFields ?? []) {
      if (item.type === "relation" && item.relationPath) {
        paths.add(item.relationPath);
      }
    }
  }
  return paths;
}

export function ResourceCreateView({ configKey }: { configKey: string }) {
  const router = useRouter();
  const config = useMemo(
    () => resources.find((resource) => resource.key === configKey),
    [configKey],
  );
  const [values, setValues] = useState<FormValues>(() => {
    if (!config) return {};
    const base = defaultValues(config.fields);
    if (config.key === "products" && !base.sku) {
      const stamp = Date.now().toString(36).toUpperCase().slice(-6);
      const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
      base.sku = `SKU-${stamp}${rand}`;
    }
    return base;
  });
  const [relations, setRelations] = useState<RelationMap>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!config) return;
    const paths = relationPaths(config.fields);
    if (paths.size === 0) return;

    let active = true;
    void Promise.all(
      [...paths].map(async (path) => {
        try {
          const result = await apiList<Record<string, unknown>>(path, {
            limit: 100,
          });
          const options = (result.data ?? []).flatMap((row) => {
            const value = row.id ?? row.user_id;
            if (!value) return [];
            const baseUnit = row.base_unit_id ?? row.baseUnitId;
            const unitSymbol = row.base_unit_symbol ?? row.baseUnitSymbol;
            const label = relationLabel(row);
            return [
              {
                value: String(value),
                label: unitSymbol ? `${label} (${unitSymbol})` : label,
                ...(baseUnit || unitSymbol
                  ? {
                      meta: {
                        ...(baseUnit
                          ? { baseUnitId: String(baseUnit) }
                          : {}),
                        ...(unitSymbol
                          ? { unitSymbol: String(unitSymbol) }
                          : {}),
                      },
                    }
                  : {}),
              },
            ];
          });
          return [path, options] as const;
        } catch {
          return [path, []] as const;
        }
      }),
    ).then((entries) => {
      if (active) setRelations(Object.fromEntries(entries));
    });

    return () => {
      active = false;
    };
  }, [config]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!config || saving) return;
    setSaving(true);
    setError(null);
    try {
      const payload = buildPayload(config.fields, values);
      await apiRequest(proxyPath(config.path), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      router.push(`/modules/${config.key}` as never);
      router.refresh();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Gagal menyimpan data.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (!config || !config.supports.create) {
    return (
      <Card>
        <CardContent className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-lg font-semibold text-slate-950">
              Halaman tambah tidak tersedia
            </h1>
            <p className="text-sm text-slate-500">
              Modul ini tidak mendukung penambahan data dari halaman khusus.
            </p>
          </div>
          <ButtonLink href="/dashboard" size="sm">
            Kembali ke dashboard
          </ButtonLink>
        </CardContent>
      </Card>
    );
  }

  const backHref = `/modules/${config.key}`;

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
            {config.label}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
            Tambah {config.label}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            {config.description}
          </p>
        </div>
        <ButtonLink href={backHref as never} variant="secondary" size="sm">
          <ArrowLeft className="h-4 w-4" />
          Kembali
        </ButtonLink>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {error}
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Data {config.label.toLowerCase()}</CardTitle>
          <CardDescription>
            Field bertanda * wajib diisi. Data langsung disimpan ke server.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            <ResourceForm
              fields={config.fields}
              values={values}
              relations={relations}
              onChange={(name, value) =>
                setValues((current) => ({ ...current, [name]: value }))
              }
            />

            <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
              <ButtonLink href={backHref as never} variant="secondary">
                Batal
              </ButtonLink>
              <Button type="submit" disabled={saving}>
                {saving ? "Menyimpan..." : `Simpan ${config.label.toLowerCase()}`}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
