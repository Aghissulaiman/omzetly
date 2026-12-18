"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { CalendarRange, Download, Upload } from "lucide-react";
import { Button, ButtonLink, Card, CardContent, Input } from "@/components/ui";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { apiList, apiRequest, proxyPath } from "@/lib/api/proxy";
import {
  buildTemplateExampleValues,
  buildTemplateMatrix,
  downloadTemplateXlsx,
  normalizeHeader,
  parseCsv,
  TEMPLATE_EXAMPLE_MARKER,
  templateFilename,
} from "@/lib/csv";
import { normalizeDecimalString } from "@/lib/format";
import type { ResourceConfig, ResourceField } from "@/lib/modules/types";
import { ModuleHeader } from "./module-header";
import { ResourceForm, type FormValues } from "./resource-form";
import { ResourceTable, type Row } from "./resource-table";

const PAGE_SIZE = 20;
const NOTICE_TONES = {
  success: "border-emerald-200 bg-emerald-50 text-emerald-700",
  warning: "border-amber-200 bg-amber-50 text-amber-800",
  danger: "border-rose-200 bg-rose-50 text-rose-700",
} as const;
type NoticeTone = keyof typeof NOTICE_TONES;
const FINANCE_KEYS = new Set([
  "sales",
  "expenses",
  "purchase-orders",
  "goods-receipts",
  "waste-events",
  "inventory-movements",
  "inventory-balances",
]);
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
    } else if (field.type === "select") {
      const value = String(raw).trim();
      const options = field.options ?? [];
      if (options.length > 0) {
        const exact = options.find((o) => o.value === value);
        const byLabel = options.find((o) => o.label.toLowerCase() === value.toLowerCase());
        const match = exact ?? byLabel;
        if (!match) {
          const allowed = options.map((o) => `${o.label} (${o.value})`).join(", ");
          throw new Error(`${field.label} "${value}" tidak valid. Pilihan: ${allowed}.`);
        }
        payload[field.name] = match.value;
      } else {
        payload[field.name] = value;
      }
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
    } else if (field.type === "number") {
      const num = Number(String(raw).replace(",", "."));
      if (Number.isNaN(num)) throw new Error(`${field.label} harus berupa angka.`);
      payload[field.name] = num;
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

/** Normalizes numeric cell text (Indonesian/English formats) to a decimal string. */
function normalizeImportNumber(raw: string): string {
  let value = raw
    .trim()
    .replace(/^(rp|idr)\.?\s*/i, "")
    .replace(/\s+/g, "");
  if (!value) return "";
  let sign = "";
  if (value.startsWith("-") || value.startsWith("+")) {
    sign = value[0] === "-" ? "-" : "";
    value = value.slice(1);
  }
  // "Rp" can also be written after the value, e.g. "5000 Rp".
  value = value.replace(/(rp|idr)\.?$/i, "");
  if (!value) return "";

  const hasComma = value.includes(",");
  const hasDot = value.includes(".");
  if (hasComma && hasDot) {
    // The last separator is the decimal separator, the other one groups thousands.
    return sign +
      (value.lastIndexOf(",") > value.lastIndexOf(".")
        ? value.replace(/\./g, "").replace(",", ".")
        : value.replace(/,/g, ""));
  }
  if (hasComma) {
    // "1,234,567" is clearly grouped thousands; otherwise a comma is decimal.
    if ((value.match(/,/g) ?? []).length > 1 && /^\d{1,3}(,\d{3})+$/.test(value)) {
      return sign + value.replace(/,/g, "");
    }
    return sign + value.replace(",", ".");
  }
  if (hasDot) {
    // "5.000" / "1.234.567" use dots as thousands separators (Indonesian style).
    if (/^\d{1,3}(\.\d{3})+$/.test(value)) return sign + value.replace(/\./g, "");
    return sign + value;
  }
  return sign + value;
}

function coerceImportValue(field: ResourceField, raw: string): string | boolean {
  const trimmed = raw.trim();
  if (field.type === "boolean") {
    const v = trimmed.toLowerCase();
    if (["1", "true", "ya", "yes", "y", "aktif", "active"].includes(v)) return true;
    if (["0", "false", "tidak", "no", "n", "nonaktif", "inactive"].includes(v)) return false;
    // default: treat non-empty as true, empty as false
    return v.length > 0;
  }
  if (field.type === "number") {
    return normalizeImportNumber(trimmed);
  }
  return trimmed;
}

type RelationLookup = Map<string, Map<string, string>>;

function normalizeLookupKey(value: string): string {
  return value.trim().toLowerCase();
}

/**
 * Builds a lookup so CSV cells can reference related data by ID or by its
 * display label (e.g. category "Minuman" instead of its UUID).
 */
function buildRelationLookup(relations: RelationMap): RelationLookup {
  const lookup: RelationLookup = new Map();
  for (const [path, options] of Object.entries(relations)) {
    const map = new Map<string, string>();
    for (const option of options) {
      map.set(normalizeLookupKey(option.value), option.value);
      map.set(normalizeLookupKey(option.label), option.value);
      const withoutUnit = option.label.replace(/\s*\([^)]*\)\s*$/, "");
      if (withoutUnit) map.set(normalizeLookupKey(withoutUnit), option.value);
    }
    lookup.set(path, map);
  }
  return lookup;
}

function resolveRelationValue(
  lookup: RelationLookup,
  path: string | undefined,
  raw: unknown,
): string {
  const value = String(raw ?? "").trim();
  if (!value) return "";
  const map = path ? lookup.get(path) : undefined;
  return map?.get(normalizeLookupKey(value)) ?? value;
}

function looksLikeUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value.trim(),
  );
}

function formatAllowedOptions(options: Array<{ label: string; value: string }>, max = 5): string {
  const labels = options.map((o) => o.label).filter(Boolean);
  if (labels.length === 0) return "";
  const shown = labels.slice(0, max);
  const more = labels.length > shown.length ? `, ... (${labels.length} opsi)` : "";
  return ` Pilihan: ${shown.join(", ")}${more}.`;
}

/** Resolves relation values (top-level and inside JSON item arrays) to IDs. */
function resolvePayloadRelations(
  fields: ResourceField[],
  payload: Record<string, unknown>,
  lookup: RelationLookup,
  relations: RelationMap,
): Record<string, unknown> {
  const resolved = { ...payload };
  for (const field of fields) {
    if (field.type === "relation" && resolved[field.name] !== undefined) {
      const raw = String(resolved[field.name] ?? "").trim();
      const mapped = resolveRelationValue(lookup, field.relationPath, raw);
      const options = field.relationPath ? relations[field.relationPath] ?? [] : [];
      const known = options.some((o) => o.value === mapped || normalizeLookupKey(o.label) === normalizeLookupKey(raw) || normalizeLookupKey(o.value) === normalizeLookupKey(raw));
      if (raw && !known && !looksLikeUuid(raw)) {
        throw new Error(
          `${field.label} "${raw}" tidak ditemukan.${formatAllowedOptions(options)}`,
        );
      }
      resolved[field.name] = mapped;
    }
    if (
      field.type === "json" &&
      field.itemFields?.length &&
      Array.isArray(resolved[field.name])
    ) {
      resolved[field.name] = (resolved[field.name] as unknown[]).map((item, index) => {
        if (item === null || typeof item !== "object" || Array.isArray(item)) {
          return item;
        }
        const next = { ...(item as Record<string, unknown>) };
        for (const itemField of field.itemFields ?? []) {
          if (itemField.type === "relation" && next[itemField.name] !== undefined) {
            const raw = String(next[itemField.name] ?? "").trim();
            const mapped = resolveRelationValue(lookup, itemField.relationPath, raw);
            const options = itemField.relationPath ? relations[itemField.relationPath] ?? [] : [];
            const known = options.some((o) => o.value === mapped || normalizeLookupKey(o.label) === normalizeLookupKey(raw) || normalizeLookupKey(o.value) === normalizeLookupKey(raw));
            if (raw && !known && !looksLikeUuid(raw)) {
              throw new Error(
                `${field.label} item ${index + 1}: ${itemField.label} "${raw}" tidak ditemukan.${formatAllowedOptions(options)}`,
              );
            }
            next[itemField.name] = mapped;
          }
        }
        return next;
      });
    }
  }
  return resolved;
}

type ProductImportRow = {
  name: string;
  sku?: string;
  barcode?: string | null;
  categoryId?: string;
  categoryName?: string;
  costPrice?: string;
  salePrice?: string;
  stockQuantity?: string;
  description?: string | null;
  imageUrl?: string | null;
  isActive?: boolean;
  trackInventory?: boolean;
  ingredients?: unknown[];
};

type ProductImportResult = {
  success: boolean;
  data: {
    created: number;
    updated: number;
    failed: number;
    errors: Array<{ row: number; name: string; message: string }>;
  };
};

const IMPORT_CHUNK_SIZE = 500;

/** Converts validated form values into a payload for /products/import. */
function buildProductImportRow(
  values: FormValues,
  lookup: RelationLookup,
): ProductImportRow {
  const name = String(values.name ?? "").trim();
  if (!name) throw new Error("Nama produk wajib diisi.");

  const row: ProductImportRow = { name };

  const sku = String(values.sku ?? "").trim();
  if (sku) row.sku = sku;

  const barcode = String(values.barcode ?? "").trim();
  if (barcode) row.barcode = barcode;

  const categoryRaw = String(values.categoryId ?? "").trim();
  if (categoryRaw) {
    const resolvedCategory = resolveRelationValue(
      lookup,
      "/categories",
      categoryRaw,
    );
    if (resolvedCategory !== categoryRaw || looksLikeUuid(resolvedCategory)) {
      row.categoryId = resolvedCategory;
    } else {
      row.categoryName = categoryRaw;
    }
  }

  const costPrice = String(values.costPrice ?? "").trim();
  if (costPrice) row.costPrice = costPrice;
  const salePrice = String(values.salePrice ?? "").trim();
  if (salePrice) row.salePrice = salePrice;
  const stockQuantity = String(values.stockQuantity ?? "").trim();
  if (stockQuantity) row.stockQuantity = stockQuantity;

  const description = String(values.description ?? "").trim();
  if (description) row.description = description;

  const imageUrl = String(values.imageUrl ?? "").trim();
  if (imageUrl) row.imageUrl = imageUrl;

  if (typeof values.isActive === "boolean") row.isActive = values.isActive;
  if (typeof values.trackInventory === "boolean") {
    row.trackInventory = values.trackInventory;
  }

  const ingredientsRaw = String(values.ingredients ?? "").trim();
  if (ingredientsRaw) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(ingredientsRaw);
    } catch {
      throw new Error("JSON Bahan produk tidak valid.");
    }
    if (Array.isArray(parsed) && parsed.length > 0) {
      row.ingredients = parsed.map((item) => {
        if (item === null || typeof item !== "object" || Array.isArray(item)) {
          return item;
        }
        const next = { ...(item as Record<string, unknown>) };
        if (next.ingredientId !== undefined) {
          next.ingredientId = resolveRelationValue(
            lookup,
            "/ingredients",
            next.ingredientId,
          );
        }
        for (const key of ["quantity", "expectedYield"] as const) {
          if (next[key] === undefined || next[key] === null || next[key] === "") {
            delete next[key];
          } else {
            next[key] = normalizeImportNumber(String(next[key]));
          }
        }
        for (const key of ["validFrom", "validUntil"] as const) {
          if (next[key] === undefined || next[key] === null || String(next[key]).trim() === "") {
            delete next[key];
          }
        }
        return next;
      });
    }
  }

  return row;
}

export function ResourceManager({
  config,
  initialRows,
  initialMeta,
  features = [],
}: {
  config: ResourceConfig;
  initialRows: Row[];
  initialMeta?: { total?: number; totalPages?: number; page?: number };
  features?: string[];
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
  const [deleteTarget, setDeleteTarget] = useState<Row | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [noticeTone, setNoticeTone] = useState<NoticeTone>("success");
  const [saving, setSaving] = useState(false);

  const isFinance = FINANCE_KEYS.has(config.key);
  // Form dengan lebih dari 1 field dibuka di halaman terpisah (bukan modal).
  const usesFormPage = config.fields.length > 1;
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
    if (usesFormPage) {
      router.push(`/modules/${config.key}/new` as never);
      return;
    }
    setValues(defaultValues(config.fields));
    setEditing({ mode: "create" });
    setError(null);
    setNotice(null);
  }

  function openEdit(row: Row) {
    if (usesFormPage) {
      if (!row.id) return;
      router.push(`/modules/${config.key}/${row.id}/edit` as never);
      return;
    }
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

  function requestDelete(row: Row) {
    setError(null);
    setNotice(null);
    setDeleteTarget(row);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    try {
      await apiRequest(proxyPath(`${config.path}/${deleteTarget.id}`), {
        method: "DELETE",
      });
      const label = relationLabel(deleteTarget);
      setDeleteTarget(null);
      setNoticeTone("success");
      setNotice(`${config.label} "${label}" berhasil dihapus.`);
      await load(page, search, dateFrom, dateTo);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Gagal menghapus data.");
    } finally {
      setDeleting(false);
    }
  }

  async function handleDownloadTemplate() {
    setError(null);
    try {
      await downloadTemplateXlsx(config, relations);
      setNoticeTone("success");
      setNotice(
        `Template ${config.label.toLowerCase()} (.xlsx) diunduh. Kolom pilihan (cabang/kategori/status/metode bayar) memakai dropdown seperti di web — pilih dari daftar, lalu import kembali file-nya.`,
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Gagal membuat template.");
    }
  }

  async function handleImportFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const name = file.name.toLowerCase();
    const isCsvLike = name.endsWith(".csv") || name.endsWith(".tsv") || name.endsWith(".txt");
    const isXlsx = name.endsWith(".xlsx");
    if (!isCsvLike && !isXlsx) {
      setError(
        "Format file belum didukung. Gunakan file template .xlsx, atau .csv (UTF-8).",
      );
      return;
    }

    setImporting(true);
    setError(null);
    setNotice(null);
    try {
      let matrix: string[][] = [];
      if (isXlsx) {
        const ExcelJS = (await import("exceljs")).default;
        const wb = new ExcelJS.Workbook();
        const buffer = await file.arrayBuffer();
        await wb.xlsx.load(buffer);
        const ws = wb.getWorksheet("Data") ?? wb.worksheets[0];
        if (!ws) throw new Error("Sheet data tidak ditemukan di file Excel.");
        ws.eachRow((row) => {
          const values: string[] = [];
          const max = Math.max(row.cellCount, ws.columnCount);
          for (let c = 1; c <= max; c++) {
            const cell = row.getCell(c);
            const v = cell.value as any;
            if (v === null || v === undefined) {
              values.push("");
            } else if (typeof v === "object") {
              // rich text / formula / date
              if (v instanceof Date) {
                const d = v as Date;
                const pad = (n: number) => String(n).padStart(2, "0");
                const hasTime = d.getHours() !== 0 || d.getMinutes() !== 0;
                values.push(hasTime
                  ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
                  : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`);
              } else if ("text" in v) {
                values.push(String(v.text ?? ""));
              } else if ("richText" in v && Array.isArray(v.richText)) {
                values.push(v.richText.map((rt: any) => rt.text ?? "").join(""));
              } else if ("result" in v) {
                values.push(String(v.result ?? ""));
              } else {
                values.push(String(v ?? ""));
              }
            } else {
              values.push(String(v));
            }
          }
          matrix.push(values.map((s) => String(s ?? "").trim()));
        });
      } else {
        const text = await file.text();
        matrix = parseCsv(text);
      }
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
        throw new Error(
          "Kolom CSV tidak cocok dengan field modul. Unduh Template CSV lalu isi sesuai kolom: " +
            config.fields.slice(0, 6).map((f) => f.name).join(", "),
        );
      }

      const exampleValues = buildTemplateExampleValues(config);
      const lookup = buildRelationLookup(relations);
      const isProductImport = config.key === "products";
      const productRows: ProductImportRow[] = [];
      const productRowLines: number[] = [];
      let success = 0;
      let failed = 0;
      let firstFailure: string | null = null;

      for (let i = 1; i < matrix.length; i++) {
        const rawRow = matrix[i];
        // Strip "#contoh" marker prefix (template example row). Supports "#contoh" or "#contoh <value>".
        const row = rawRow.map((cell) => {
          const trimmed = cell.trim();
          const lower = trimmed.toLowerCase();
          if (lower === TEMPLATE_EXAMPLE_MARKER) return "";
          if (lower.startsWith(TEMPLATE_EXAMPLE_MARKER + " ")) return trimmed.slice(TEMPLATE_EXAMPLE_MARKER.length + 1).trim();
          return cell;
        });
        if (!row.some((cell) => String(cell ?? "").trim() !== "")) continue;
        // Skip only a row that still contains exactly the generated example values.
        const untouchedExample = mappedIndexes.every(({ index, field }) => {
          const cell = String(row[index] ?? "").trim();
          const expected = String(exampleValues[field.name] ?? "").trim();
          return cell === expected;
        });
        if (untouchedExample) continue;
        const rowValues: FormValues = { ...defaultValues(config.fields) };
        for (const { index, field } of mappedIndexes) {
          const cell = row[index] ?? "";
          if (cell.trim() === "" && !field.required) continue;
          rowValues[field.name] = coerceImportValue(field, cell);
        }

        if (isProductImport) {
          try {
            productRows.push(buildProductImportRow(rowValues, lookup));
            productRowLines.push(i + 1);
          } catch (cause) {
            failed++;
            if (!firstFailure) {
              const reason = cause instanceof Error ? cause.message : "Data tidak valid.";
              firstFailure = `Baris ${i + 1}: ${reason}`;
            }
          }
          continue;
        }

        try {
          const payload = resolvePayloadRelations(
            config.fields,
            buildPayload(config.fields, rowValues),
            lookup,
            relations,
          );
          const res = await apiRequest(proxyPath(config.path), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          if (res && typeof res === "object" && "success" in (res as any) && (res as any).success === false) {
            const msg = (res as any)?.error?.message || "Data tidak valid.";
            throw new Error(String(msg));
          }
          success++;
        } catch (cause) {
          failed++;
          if (!firstFailure) {
            const reason = cause instanceof Error ? cause.message : "Data tidak valid.";
            firstFailure = `Baris ${i + 1}: ${reason}`;
          }
        }
      }

      for (let start = 0; start < productRows.length; start += IMPORT_CHUNK_SIZE) {
        const chunk = productRows.slice(start, start + IMPORT_CHUNK_SIZE);
        try {
          const response = await apiRequest<ProductImportResult>(
            proxyPath("/products/import"),
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ rows: chunk }),
            },
          );
          const result = response.data;
          success += result.created + result.updated;
          failed += result.failed;
          if (!firstFailure && result.errors.length > 0) {
            const first = result.errors[0];
            const sourceLine =
              productRowLines[start + first.row - 1] ?? start + first.row;
            firstFailure = `Baris ${sourceLine}: ${first.message}`;
          }
        } catch (cause) {
          failed += chunk.length;
          if (!firstFailure) {
            const firstLine = productRowLines[start] ?? start + 1;
            const lastLine = productRowLines[start + chunk.length - 1] ?? start + chunk.length;
            const reason = cause instanceof Error ? cause.message : "Import produk gagal.";
            firstFailure =
              firstLine === lastLine
                ? `Baris ${firstLine}: ${reason}`
                : `Baris ${firstLine}-${lastLine}: ${reason}`;
          }
        }
      }

      await load(1, search, dateFrom, dateTo);
      router.refresh();
      if (success === 0 && failed === 0) {
        setNoticeTone("warning");
        setNotice(
          "Tidak ada baris data yang diimport. Pastikan file berisi data selain baris contoh yang masih kosong.",
        );
      } else if (success === 0) {
        setNoticeTone("danger");
        setNotice(
          `Import gagal: ${failed} baris tidak diimport. ${firstFailure ?? ""}`.trim(),
        );
      } else {
        setNoticeTone(failed > 0 ? "warning" : "success");
        setNotice(
          `Import selesai: ${success} berhasil${failed ? `, ${failed} gagal. ${firstFailure ?? ""}` : "."}`,
        );
      }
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
          role={noticeTone === "danger" ? "alert" : "status"}
          className={`rounded-xl border px-4 py-3 text-sm ${NOTICE_TONES[noticeTone]}`}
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
              className="flex w-full max-w-3xl flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end"
            >
              <div className="min-w-0 flex-1">
                <Input
                  value={draftSearch}
                  onChange={(event) => setDraftSearch(event.target.value)}
                  placeholder={`Cari ${config.label.toLowerCase()}.`}
                />
              </div>
              {hasDateFilter ? (
                <>
                  <div className="min-w-0 sm:min-w-[150px]">
                    <label className="mb-1 block text-[11px] font-medium text-slate-500">Dari tanggal</label>
                    <Input type="date" value={draftFrom} onChange={(event) => setDraftFrom(event.target.value)} />
                  </div>
                  <div className="min-w-0 sm:min-w-[150px]">
                    <label className="mb-1 block text-[11px] font-medium text-slate-500">Sampai tanggal</label>
                    <Input type="date" value={draftTo} onChange={(event) => setDraftTo(event.target.value)} />
                  </div>
                </>
              ) : null}
              <Button type="submit" variant="secondary" size="sm">
                {hasDateFilter ? <><CalendarRange className="h-4 w-4" /> Terapkan</> : "Cari"}
              </Button>
            </form>
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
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
                    accept=".xlsx,.csv,.tsv,.txt,text/csv,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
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
                    {importing ? "Mengimpor..." : "Import"}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => void handleDownloadTemplate()}
                  >
                    <Download className="h-4 w-4" />
                    Download Template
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
                usesFormPage ? (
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
              agar nama kolom sesuai. Baris contoh boleh dihapus atau ditimpa;
              baris contoh yang masih kosong akan diabaikan, sedangkan baris yang
              sudah diisi tetap diimport. Jika dari Excel, simpan sebagai{" "}
              <span className="font-medium">CSV UTF-8</span>. Angka boleh memakai
              format Indonesia (mis. <span className="font-medium">5.000</span>).
              Kolom relasi bisa diisi ID maupun nama data terkait (mis. nama
              kategori atau bahan).
              {config.key === "products"
                ? " SKU boleh dikosongkan; sistem akan membuatkannya otomatis."
                : null}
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
              onDelete={requestDelete}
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
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:px-6">
                <div className="min-w-0">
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
                  className="shrink-0 rounded-lg px-3 py-1.5 text-sm text-slate-500 hover:bg-slate-100"
                >
                  Tutup
                </button>
              </div>

              <div className="space-y-5 px-6 py-5">
                <ResourceForm
                  fields={config.fields}
                  values={values}
                  relations={relations}
                  features={features}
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus data?"
        description={
          deleteTarget
            ? `Anda akan menghapus ${config.label.toLowerCase()} "${relationLabel(
                deleteTarget,
              )}". Tindakan ini tidak bisa dibatalkan.`
            : ""
        }
        confirmLabel="Ya, hapus"
        loading={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
