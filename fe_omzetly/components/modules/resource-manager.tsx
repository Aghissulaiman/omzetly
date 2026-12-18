"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Button, Card, CardContent, Input } from "@/components/ui";
import { apiList, apiRequest, proxyPath } from "@/lib/api/proxy";
import { normalizeDecimalString } from "@/lib/format";
import type { ResourceConfig, ResourceField } from "@/lib/modules/types";
import { ModuleHeader } from "./module-header";
import { ResourceForm, type FormValues } from "./resource-form";
import { ResourceTable, type Row } from "./resource-table";

const PAGE_SIZE = 20;

type RelationMap = Record<
  string,
  Array<{
    value: string;
    label: string;
    meta?: { baseUnitId?: string; unitSymbol?: string };
  }>
>;
type Editing = { mode: "create" } | { mode: "edit"; row: Row } | null;

function camel(key: string) {
  return key.replace(/_([a-z])/g, (_, char: string) => char.toUpperCase());
}

function snake(key: string) {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[-\s]+/g, "_")
    .toLowerCase();
}

function valueAt(row: Row, key: string): unknown {
  return row[key] ?? row[camel(key)] ?? row[snake(key)];
}

function relationLabel(row: Row): string {
  const candidates = [
    "name",
    "display_name",
    "displayName",
    "code",
    "symbol",
    "receipt_number",
    "receiptNumber",
    "order_number",
    "event_number",
    "batch_code",
    "sku",
    "email",
    "id",
  ];
  for (const key of candidates) {
    const value = valueAt(row, key);
    if (value !== undefined && value !== null && value !== "") return String(value);
  }
  return String(row.id ?? "");
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function toDateInput(value: unknown): string {
  if (value === undefined || value === null || value === "") return "";
  const text = String(value);
  const match = /^\d{4}-\d{2}-\d{2}/.exec(text);
  if (match) return match[0];
  const date = new Date(text);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function toDateTimeInput(value: unknown): string {
  if (value === undefined || value === null || value === "") return "";
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function defaultFieldValue(field: ResourceField, row?: Row): string | boolean {
  if (field.type === "boolean") {
    if (row) return Boolean(valueAt(row, field.name));
    return field.defaultValue === undefined ? false : Boolean(field.defaultValue);
  }

  if (row) {
    const value = valueAt(row, field.name);
    if (value === undefined || value === null) return "";
    if (field.type === "date") return toDateInput(value);
    if (field.type === "datetime") return toDateTimeInput(value);
    if (field.type === "json") return JSON.stringify(value, null, 2);
    if (field.type === "number") return normalizeDecimalString(String(value));
    return String(value);
  }

  if (field.type === "json") {
    return field.example
      ? JSON.stringify(field.example, null, 2)
      : field.jsonType === "object"
        ? "{}"
        : "[]";
  }
  if (field.defaultValue !== undefined) return String(field.defaultValue);
  if (field.type === "select" && field.options?.length && field.required) {
    return field.options[0].value;
  }
  return "";
}

function defaultValues(fields: ResourceField[], row?: Row): FormValues {
  const values: FormValues = {};
  for (const field of fields) {
    values[field.name] = defaultFieldValue(field, row);
  }
  return values;
}

function buildPayload(fields: ResourceField[], values: FormValues): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  for (const field of fields) {
    const raw = values[field.name];
    if (raw === undefined || raw === "") {
      if (field.required) throw new Error(`${field.label} wajib diisi.`);
      continue;
    }
    if (field.type === "boolean") {
      payload[field.name] = Boolean(raw);
    } else if (field.type === "json") {
      let parsed: unknown;
      try {
        parsed = JSON.parse(String(raw));
      } catch {
        throw new Error(`JSON ${field.label} tidak valid.`);
      }
      if (Array.isArray(parsed)) {
        if (field.required && parsed.length === 0) {
          throw new Error(`${field.label} minimal berisi satu item.`);
        }
        if (!field.required && parsed.length === 0 && !field.sendEmpty) continue;
        if (field.itemFields?.length) {
          parsed = parsed.map((item, index) => {
            if (item === null || typeof item !== "object" || Array.isArray(item)) {
              throw new Error(`${field.label} item ${index + 1} tidak valid.`);
            }
            const row = { ...(item as Record<string, unknown>) };
            for (const itemField of field.itemFields ?? []) {
              const itemValue = row[itemField.name];
              if (
                itemField.required &&
                (itemValue === undefined || itemValue === null || itemValue === "")
              ) {
                throw new Error(
                  `${field.label} item ${index + 1}: ${itemField.label} wajib diisi.`,
                );
              }
              if (!itemField.required && (itemValue === undefined || itemValue === "")) {
                delete row[itemField.name];
              }
            }
            return row;
          });
        }
      }
      payload[field.name] = parsed;
    } else if (field.type === "date") {
      payload[field.name] = String(raw).slice(0, 10);
    } else if (field.type === "datetime") {
      const date = new Date(String(raw));
      if (Number.isNaN(date.getTime())) throw new Error(`${field.label} tidak valid.`);
      payload[field.name] = date.toISOString();
    } else {
      payload[field.name] = raw;
    }
  }
  return payload;
}

function listParams(config: ResourceConfig, page: number, search: string) {
  const params: Record<string, string | number> = { page, limit: PAGE_SIZE };
  if (search) params.search = search;
  return params;
}

export function ResourceManager({
  config,
  initialRows,
  initialMeta,
}: {
  config: ResourceConfig;
  initialRows: Row[];
  initialMeta?: { total?: number; totalPages?: number; page?: number };
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [rows, setRows] = useState<Row[]>(initialRows);
  const [meta, setMeta] = useState(initialMeta);
  const [page, setPage] = useState(initialMeta?.page ?? 1);
  const [search, setSearch] = useState("");
  const [draftSearch, setDraftSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState<Editing>(null);
  const [values, setValues] = useState<FormValues>({});
  const [relations, setRelations] = useState<RelationMap>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(
    async (nextPage = page, query = search) => {
      setLoading(true);
      setError(null);
      try {
        const result = await apiList<Row>(config.path, listParams(config, nextPage, query));
        setRows(Array.isArray(result.data) ? result.data : []);
        setMeta(result.meta);
        setPage(nextPage);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Gagal memuat data.");
      } finally {
        setLoading(false);
      }
    },
    [config, page, search],
  );

  useEffect(() => {
    if (searchParams.get("create") === "1" && config.supports.create) {
      setValues(defaultValues(config.fields));
      setEditing({ mode: "create" });
      setError(null);
      router.replace(`/modules/${config.key}`);
    }
    // only run on mount / param change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    const paths = new Set<string>();
    for (const field of config.fields) {
      if (field.type === "relation" && field.relationPath) paths.add(field.relationPath);
      for (const item of field.itemFields ?? []) {
        if (item.type === "relation" && item.relationPath) paths.add(item.relationPath);
      }
    }
    for (const column of config.columns) {
      if (column.relationPath) paths.add(column.relationPath);
    }
    if (paths.size === 0) return;

    let active = true;
    void Promise.all(
      [...paths].map(async (path) => {
        try {
          const result = await apiList<Row>(path, { limit: 100 });
          const relatedRows = Array.isArray(result.data) ? result.data : [];
          const options = relatedRows.flatMap((row) => {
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
                        ...(baseUnit ? { baseUnitId: String(baseUnit) } : {}),
                        ...(unitSymbol ? { unitSymbol: String(unitSymbol) } : {}),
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
  }, [config.fields, config.columns]);

  function openCreate() {
    setValues(defaultValues(config.fields));
    setEditing({ mode: "create" });
    setError(null);
  }

  function openEdit(row: Row) {
    setValues(defaultValues(config.fields, row));
    setEditing({ mode: "edit", row });
    setError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError(null);

    try {
      const payload = buildPayload(config.fields, values);
      const target =
        editing.mode === "create"
          ? proxyPath(config.path)
          : proxyPath(`${config.path}/${editing.row.id}`);
      await apiRequest(target, {
        method: editing.mode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      setEditing(null);
      await load(1, search);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Gagal menyimpan data.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(row: Row) {
    const label = relationLabel(row);
    if (!window.confirm(`Hapus ${config.label.toLowerCase()} "${label}"?`)) return;
    setError(null);
    try {
      await apiRequest(proxyPath(`${config.path}/${row.id}`), { method: "DELETE" });
      await load(page, search);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Gagal menghapus data.");
    }
  }

  const totalPages = meta?.totalPages ?? 1;
  const itemSection = config.fields.find(
    (field) => field.type === "json" && field.itemFields?.length,
  );

  return (
    <div className="space-y-6">
      <ModuleHeader config={config} />

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {error}
        </div>
      ) : null}

      <Card>
        <CardContent className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void load(1, draftSearch);
                setSearch(draftSearch);
              }}
              className="flex w-full max-w-sm gap-2"
            >
              <Input
                value={draftSearch}
                onChange={(event) => setDraftSearch(event.target.value)}
                placeholder={`Cari ${config.label.toLowerCase()}…`}
              />
              <Button type="submit" variant="secondary" size="sm">
                Cari
              </Button>
            </form>
            <div className="flex items-center gap-2">
              {search ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setDraftSearch("");
                    setSearch("");
                    void load(1, "");
                  }}
                >
                  Hapus filter
                </Button>
              ) : null}
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => void load(page, search)}
                disabled={loading}
              >
                {loading ? "Memuat…" : "Segarkan"}
              </Button>
              {config.supports.create ? (
                <Button type="button" size="sm" onClick={openCreate}>
                  Tambah {config.label}
                </Button>
              ) : null}
            </div>
          </div>

          <div className={loading ? "opacity-60 transition-opacity" : "transition-opacity"}>
            <ResourceTable
              rows={rows}
              columns={config.columns}
              relations={relations}
              canEdit={config.supports.edit}
              canDelete={config.supports.remove}
              onEdit={openEdit}
              onDelete={(row) => void handleDelete(row)}
            />
          </div>

          {totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-slate-100 pt-4 text-sm">
              <span className="text-slate-500">
                Halaman {page} dari {totalPages}
                {meta?.total ? ` · ${meta.total} data` : ""}
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1 || loading}
                  onClick={() => void load(page - 1, search)}
                >
                  Sebelumnya
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={page >= totalPages || loading}
                  onClick={() => void load(page + 1, search)}
                >
                  Berikutnya
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {editing ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-6">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-t-2xl bg-white shadow-xl sm:rounded-2xl">
            <form onSubmit={handleSubmit}>
              <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                <div>
                  <h2 className="text-lg font-semibold text-slate-950">
                    {editing.mode === "create" ? "Tambah" : "Ubah"} {config.label}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {itemSection
                      ? `Lengkapi data utama, lalu tambahkan ${itemSection.label.toLowerCase()}.`
                      : "Field bertanda * wajib diisi. Data langsung dikirim ke backend dan tidak disimpan lokal."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-lg px-3 py-1.5 text-sm text-slate-500 hover:bg-slate-100"
                >
                  Tutup
                </button>
              </div>

              <div className="space-y-5 px-6 py-5">
                {config.key === "units" && editing.mode === "create" ? (
                  <div className="rounded-xl border border-brand-100 bg-brand-50/60 p-3">
                    <p className="mb-2 text-xs font-semibold text-brand-800">Pilihan cepat satuan (klik untuk isi otomatis):</p>
                    <div className="flex flex-wrap gap-2">
                      {[
                        { name: "Kilogram", symbol: "kg", dimension: "mass" },
                        { name: "Gram", symbol: "g", dimension: "mass" },
                        { name: "Liter", symbol: "L", dimension: "volume" },
                        { name: "Mililiter", symbol: "ml", dimension: "volume" },
                        { name: "Pcs", symbol: "pcs", dimension: "count" },
                        { name: "Porsi", symbol: "porsi", dimension: "count" },
                        { name: "Box", symbol: "box", dimension: "count" },
                        { name: "Botol", symbol: "btl", dimension: "count" },
                      ].map((p) => (
                        <button
                          key={p.symbol + p.name}
                          type="button"
                          onClick={() => setValues((prev) => ({ ...prev, name: p.name, symbol: p.symbol, dimension: p.dimension }))}
                          className="rounded-lg border border-brand-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-brand-100 hover:text-brand-800"
                        >
                          {p.name} ({p.symbol})
                        </button>
                      ))}
                    </div>
                    <p className="mt-2 text-[11px] text-slate-500">Pilih satuan sesuai barang (kg/g/pcs/liter/dll). Tidak perlu perbandingan/konversi.</p>
                  </div>
                ) : null}
                <ResourceForm
                  fields={config.fields}
                  values={values}
                  relations={relations}
                  onChange={(name, value) =>
                    setValues((current) => ({ ...current, [name]: value }))
                  }
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 px-6 py-4">
                <Button type="button" variant="secondary" onClick={() => setEditing(null)}>
                  Batal
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? "Menyimpan…" : "Simpan"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
