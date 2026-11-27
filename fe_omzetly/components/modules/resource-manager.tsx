"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Button, Card, CardContent, Input } from "@/components/ui";
import { apiList, apiRequest, proxyPath } from "@/lib/api/proxy";
import type { ResourceConfig, ResourceField } from "@/lib/modules/types";
import { ModuleHeader } from "./module-header";
import { ResourceForm, type FormValues } from "./resource-form";
import { ResourceTable, type Row } from "./resource-table";

const PAGE_SIZE = 20;

type RelationMap = Record<string, Array<{ value: string; label: string }>>;
type Editing = { mode: "create" } | { mode: "edit"; row: Row } | null;

function camel(key: string) {
  return key.replace(/_([a-z])/g, (_, char: string) => char.toUpperCase());
}

function valueAt(row: Row, key: string): unknown {
  return row[key] ?? row[camel(key)];
}

function relationLabel(row: Row): string {
  const candidates = ["name", "displayName", "code", "symbol", "receiptNumber", "sku", "id"];
  for (const key of candidates) {
    const value = valueAt(row, key);
    if (value !== undefined && value !== null && value !== "") return String(value);
  }
  return String(row.id ?? "");
}

function defaultValues(fields: ResourceField[], row?: Row): FormValues {
  const values: FormValues = {};
  for (const field of fields) {
    if (field.type === "boolean") {
      values[field.name] = row ? Boolean(valueAt(row, field.name)) : false;
      continue;
    }
    if (row) {
      const value = valueAt(row, field.name);
      values[field.name] = value === undefined || value === null ? "" : String(value);
      continue;
    }
    if (field.type === "json") {
      values[field.name] = field.example
        ? JSON.stringify(field.example, null, 2)
        : field.jsonType === "object"
          ? "{}"
          : "[]";
    } else if (field.type === "select" && field.options?.length && field.required) {
      values[field.name] = field.options[0].value;
    } else {
      values[field.name] = "";
    }
  }
  return values;
}

function buildPayload(fields: ResourceField[], values: FormValues): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  for (const field of fields) {
    const raw = values[field.name];
    if (raw === undefined || raw === "") {
      if (field.required) payload[field.name] = "";
      continue;
    }
    if (field.type === "boolean") {
      payload[field.name] = Boolean(raw);
    } else if (field.type === "json") {
      try {
        payload[field.name] = JSON.parse(String(raw));
      } catch {
        throw new Error(`JSON ${field.label} tidak valid.`);
      }
    } else if (field.type === "datetime") {
      payload[field.name] = new Date(String(raw)).toISOString();
    } else {
      payload[field.name] = raw;
    }
  }
  return payload;
}

function listParams(config: ResourceConfig, page: number, search: string) {
  const params: Record<string, string | number> = { page, limit: PAGE_SIZE };
  if (search) params.search = search;
  if (config.path.startsWith("/reports/")) {
    const to = new Date();
    const from = new Date(to);
    from.setDate(from.getDate() - 29);
    params.fromDate = from.toISOString();
    params.toDate = to.toISOString();
  }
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
        setRows(result.data ?? []);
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
    if (!editing) return;
    const paths = [
      ...new Set(
        config.fields
          .filter((field) => field.type === "relation" && field.relationPath)
          .map((field) => field.relationPath as string),
      ),
    ];
    if (paths.length === 0) return;

    let active = true;
    void Promise.all(
      paths.map(async (path) => {
        try {
          const result = await apiList<Row>(path, { limit: 100 });
          return [path, (result.data ?? []).map((row) => ({ value: String(row.id), label: relationLabel(row) }))] as const;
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
  }, [editing, config.fields]);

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

  return (
    <div className="space-y-6">
      <ModuleHeader config={config} />

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200"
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
              canEdit={config.supports.edit}
              canDelete={config.supports.remove}
              onEdit={openEdit}
              onDelete={(row) => void handleDelete(row)}
            />
          </div>

          {totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-zinc-100 pt-4 text-sm dark:border-zinc-800">
              <span className="text-zinc-500 dark:text-zinc-400">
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
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-6">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-t-2xl bg-white shadow-xl sm:rounded-2xl dark:bg-zinc-900">
            <form onSubmit={handleSubmit}>
              <div className="flex items-center justify-between border-b border-zinc-100 px-6 py-4 dark:border-zinc-800">
                <div>
                  <h2 className="text-lg font-semibold text-zinc-950 dark:text-white">
                    {editing.mode === "create" ? "Tambah" : "Ubah"} {config.label}
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Field bertanda * wajib diisi.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-lg px-3 py-1.5 text-sm text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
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

              <div className="flex justify-end gap-2 border-t border-zinc-100 px-6 py-4 dark:border-zinc-800">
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
