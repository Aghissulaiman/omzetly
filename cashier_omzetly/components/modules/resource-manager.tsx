"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { CalendarRange, Download, Upload } from "lucide-react";
import { Button, ButtonLink, Card, CardContent, Input } from "@/components/ui";
import { apiList, apiRequest, proxyPath } from "@/lib/api/proxy";
import {
  buildTemplateMatrix,
  downloadCsv,
  normalizeHeader,
  parseCsv,
  TEMPLATE_EXAMPLE_MARKER,
  templateFilename,
} from "@/lib/csv";
import type { ResourceConfig, ResourceField } from "@/lib/modules/types";
import { ModuleHeader } from "./module-header";
import { ResourceForm, type FormValues } from "./resource-form";
import { ResourceTable, type Row } from "./resource-table";

const PAGE_SIZE = 20;
const FINANCE_KEYS = new Set([
  "sales",
  "expenses",
  "purchase-orders",
  "goods-receipts",
  "waste-events",
  "inventory-movements",
  "inventory-balances",
]);
// Modul yang formulir tambahnya dibuka di halaman khusus, bukan modal.
const CREATE_PAGE_KEYS = new Set(["products", "expenses"]);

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

export function relationLabel(row: Row): string {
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

export function defaultValues(fields: ResourceField[], row?: Row): FormValues {
  const values: FormValues = {};
  for (const field of fields) {
    values[field.name] = defaultFieldValue(field, row);
  }
  return values;
}

export function buildPayload(fields: ResourceField[], values: FormValues): Record<string, unknown> {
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

function listParams(config: ResourceConfig, page: number, search: string, from?: string, to?: string) {
  const params: Record<string, string | number> = { page, limit: PAGE_SIZE };
  if (search) params.search = search;
  if (from) {
    params.from = from;
    params.date_from = from;
    params.start_date = from;
  }
  if (to) {
    params.to = to;
    params.date_to = to;
    params.end_date = to;
  }
  return params;
}

function detectDateKey(config: ResourceConfig): string | null {
  const candidates = ["date", "paid_at", "occurred_at", "ordered_at", "received_at", "created_at", "updated_at"];
  const columnKeys = config.columns.map((c) => c.key);
  for (const c of candidates) {
    if (columnKeys.includes(c)) return c;
  }
  for (const c of candidates) {
    if (config.fields.some((f) => f.name === c)) return c;
  }
  return null;
}

function coerceImportValue(field: ResourceField, raw: string): string | boolean {
  if (field.type === "boolean") {
    const v = raw.trim().toLowerCase();
    return ["1", "true", "ya", "yes", "y", "aktif", "active"].includes(v);
  }
  return raw;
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
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<Row[]>(initialRows);
  const [meta, setMeta] = useState(initialMeta);
  const [page, setPage] = useState(initialMeta?.page ?? 1);
  const [search, setSearch] = useState("");
  const [draftSearch, setDraftSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [draftFrom, setDraftFrom] = useState("");
  const [draftTo, setDraftTo] = useState("");
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [editing, setEditing] = useState<Editing>(null);
  const [values, setValues] = useState<FormValues>({});
  const [relations, setRelations] = useState<RelationMap>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const isFinance = FINANCE_KEYS.has(config.key);
  const usesCreatePage = CREATE_PAGE_KEYS.has(config.key);
  const dateKey = useMemo(() => detectDateKey(config), [config]);

  const load = useCallback(
    async (nextPage = page, query = search, from = dateFrom, to = dateTo) => {
      setLoading(true);
      setError(null);
      try {
        const result = await apiList<Row>(config.path, listParams(config, nextPage, query, from, to));
        setRows(result.data ?? []);
        setMeta(result.meta);
        setPage(nextPage);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Gagal memuat data.");
      } finally {
        setLoading(false);
      }
    },
    [config, page, search, dateFrom, dateTo],
  );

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

  const displayedRows = useMemo(() => {
    if (!dateKey || (!dateFrom && !dateTo)) return rows;
    return rows.filter((row) => {
      const raw = valueAt(row, dateKey);
      if (raw === undefined || raw === null || raw === "") return false;
      const day = toDateInput(raw);
      if (!day) return false;
      if (dateFrom && day < dateFrom) return false;
      if (dateTo && day > dateTo) return false;
      return true;
    });
  }, [rows, dateKey, dateFrom, dateTo]);

  function openCreate() {
    setValues(defaultValues(config.fields));
    setEditing({ mode: "create" });
    setError(null);
    setNotice(null);
  }

  function openEdit(row: Row) {
    setValues(defaultValues(config.fields, row));
    setEditing({ mode: "edit", row });
    setError(null);
    setNotice(null);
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
      await load(1, search, dateFrom, dateTo);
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
      await load(page, search, dateFrom, dateTo);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Gagal menghapus data.");
    }
  }

  function handleDownloadTemplate() {
    downloadCsv(templateFilename(config), buildTemplateMatrix(config));
    setError(null);
    setNotice(
      `Template ${config.label.toLowerCase()} diunduh. Isi satu baris per data, lalu import kembali file CSV tersebut.`,
    );
  }

  async function handleImportFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const name = file.name.toLowerCase();
    if (!name.endsWith(".csv")) {
      setError("Format file belum didukung untuk import langsung. Gunakan file .csv (Excel bisa simpan sebagai CSV).");
      return;
    }

    setImporting(true);
    setError(null);
    setNotice(null);
    try {
      const text = await file.text();
      const matrix = parseCsv(text);
      if (matrix.length < 2) throw new Error("File CSV kosong atau tidak memiliki data.");

      const headers = matrix[0].map(normalizeHeader);
      const fieldByName = new Map<string, ResourceField>();
      for (const field of config.fields) {
        fieldByName.set(normalizeHeader(field.name), field);
        fieldByName.set(normalizeHeader(field.label), field);
      }

      const mappedIndexes = headers
        .map((header, index) => ({ index, field: fieldByName.get(header) }))
        .filter((item): item is { index: number; field: ResourceField } => Boolean(item.field));

      if (mappedIndexes.length === 0) {
        throw new Error("Kolom CSV tidak cocok dengan field modul. Gunakan nama kolom seperti: " + config.fields.slice(0, 5).map((f) => f.name).join(", "));
      }

      let success = 0;
      let failed = 0;
      let firstFailure: string | null = null;
      for (let i = 1; i < matrix.length; i++) {
        const rawRow = matrix[i];
        if (!rawRow.some((cell) => cell.trim() !== "")) continue;
        // The generated template marks its example row so it is skipped
        // automatically even if the user leaves it in the file.
        if (
          (rawRow[0] ?? "").trim().toLowerCase() === TEMPLATE_EXAMPLE_MARKER
        ) {
          continue;
        }
        const rowValues: FormValues = { ...defaultValues(config.fields) };
        for (const { index, field } of mappedIndexes) {
          const cell = rawRow[index] ?? "";
          if (cell === "" && !field.required) continue;
          rowValues[field.name] = coerceImportValue(field, cell);
        }
        try {
          const payload = buildPayload(config.fields, rowValues);
          await apiRequest(proxyPath(config.path), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          success++;
        } catch (cause) {
          failed++;
          firstFailure ??=
            cause instanceof Error ? cause.message : "Sebagian baris tidak valid.";
        }
      }

      await load(1, search, dateFrom, dateTo);
      router.refresh();
      setNotice(
        `Import selesai: ${success} berhasil${failed ? `, ${failed} gagal. ${firstFailure ?? ""}` : ""}.`,
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Gagal import file.");
    } finally {
      setImporting(false);
    }
  }

  const totalPages = meta?.totalPages ?? 1;
  const itemSection = config.fields.find(
    (field) => field.type === "json" && field.itemFields?.length,
  );
  const hasDateFilter = isFinance || Boolean(dateKey);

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
      {notice ? (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
        >
          {notice}
        </div>
      ) : null}

      <Card>
        <CardContent className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <form
              onSubmit={(event) => {
                event.preventDefault();
                setDateFrom(draftFrom);
                setDateTo(draftTo);
                void load(1, draftSearch, draftFrom, draftTo);
                setSearch(draftSearch);
              }}
              className="flex w-full max-w-3xl flex-wrap items-end gap-2"
            >
              <div className="min-w-[220px] flex-1">
                <Input
                  value={draftSearch}
                  onChange={(event) => setDraftSearch(event.target.value)}
                  placeholder={`Cari ${config.label.toLowerCase()}.`}
                />
              </div>
              {hasDateFilter ? (
                <>
                  <div className="min-w-[150px]">
                    <label className="mb-1 block text-[11px] font-medium text-slate-500">Dari tanggal</label>
                    <Input type="date" value={draftFrom} onChange={(event) => setDraftFrom(event.target.value)} />
                  </div>
                  <div className="min-w-[150px]">
                    <label className="mb-1 block text-[11px] font-medium text-slate-500">Sampai tanggal</label>
                    <Input type="date" value={draftTo} onChange={(event) => setDraftTo(event.target.value)} />
                  </div>
                </>
              ) : null}
              <Button type="submit" variant="secondary" size="sm">
                {hasDateFilter ? <><CalendarRange className="h-4 w-4" /> Terapkan</> : "Cari"}
              </Button>
            </form>
            <div className="flex flex-wrap items-center gap-2">
              {(search || dateFrom || dateTo) ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setDraftSearch("");
                    setSearch("");
                    setDraftFrom("");
                    setDraftTo("");
                    setDateFrom("");
                    setDateTo("");
                    void load(1, "", "", "");
                  }}
                >
                  Hapus filter
                </Button>
              ) : null}
              {config.supports.create ? (
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,text/csv"
                    className="hidden"
                    onChange={(event) => void handleImportFile(event)}
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={importing}
                  >
                    <Upload className="h-4 w-4" />
                    {importing ? "Mengimpor..." : "Import CSV"}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleDownloadTemplate}
                  >
                    <Download className="h-4 w-4" />
                    Template CSV
                  </Button>
                </>
              ) : null}
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => void load(page, search, dateFrom, dateTo)}
                disabled={loading}
              >
                {loading ? "Memuat." : "Segarkan"}
              </Button>
              {config.supports.create ? (
                usesCreatePage ? (
                  <ButtonLink
                    href={`/modules/${config.key}/new` as never}
                    size="sm"
                  >
                    Tambah {config.label}
                  </ButtonLink>
                ) : (
                  <Button type="button" size="sm" onClick={openCreate}>
                    Tambah {config.label}
                  </Button>
                )
              ) : null}
            </div>
          </div>

          {config.supports.create ? (
            <p className="text-xs text-slate-500">
              Gunakan <span className="font-semibold text-slate-600">Template CSV</span>{" "}
              agar nama kolom sesuai. Baris contoh bertanda # diabaikan saat
              import. Kolom relasi diisi ID data terkait dan kolom JSON diisi
              format JSON yang valid.
            </p>
          ) : null}

          {hasDateFilter && (dateFrom || dateTo) ? (
            <p className="text-xs text-slate-500">
              Menampilkan data{dateFrom ? ` dari ${dateFrom}` : ""}{dateTo ? ` sampai ${dateTo}` : ""}.
            </p>
          ) : null}

          <div className={loading ? "opacity-60 transition-opacity" : "transition-opacity"}>
            <ResourceTable
              rows={displayedRows}
              columns={config.columns}
              relations={relations}
              canView={config.key === "products"}
              canEdit={config.supports.edit}
              canDelete={config.supports.remove}
              onView={(row) => {
                if (row.id) router.push(`/products/${row.id}` as never);
              }}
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
                  onClick={() => void load(page - 1, search, dateFrom, dateTo)}
                >
                  Sebelumnya
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={page >= totalPages || loading}
                  onClick={() => void load(page + 1, search, dateFrom, dateTo)}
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
                      : "Field bertanda * wajib diisi."}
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
                  {saving ? "Menyimpan." : "Simpan"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
