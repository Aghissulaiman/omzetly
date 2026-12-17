"use client";

import { useCallback, useMemo, useState, type FormEvent } from "react";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Label } from "@/components/ui";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useInitialLoad } from "@/lib/use-initial-load";

type PermissionOption = { resource: string; action: "read" | "write" | "delete"; key: string };
type RoleRow = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  permissions: string[];
  isSystem: boolean;
  builtIn: boolean;
};

type RolesPayload = { builtIn: RoleRow[]; custom: RoleRow[] };

type FormState = { key: string; name: string; description: string; permissions: string[] };

const emptyForm: FormState = { key: "", name: "", description: "", permissions: [] };

const ACTION_LABEL: Record<string, string> = { read: "Lihat", write: "Ubah", delete: "Hapus" };

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });
  const payload = (await res.json().catch(() => null)) as
    | { success?: boolean; data?: T; error?: { message?: string } }
    | null;
  if (!res.ok || !payload?.success) {
    throw new Error(payload?.error?.message ?? `Request gagal (${res.status})`);
  }
  return payload.data as T;
}

function groupByResource(options: PermissionOption[]) {
  const map = new Map<string, PermissionOption[]>();
  for (const opt of options) {
    const list = map.get(opt.resource) ?? [];
    list.push(opt);
    map.set(opt.resource, list);
  }
  return [...map.entries()];
}

export function RolesSection() {
  const [roles, setRoles] = useState<RolesPayload | null>(null);
  const [options, setOptions] = useState<PermissionOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RoleRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const grouped = useMemo(() => groupByResource(options), [options]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [rolesData, permData] = await Promise.all([
        api<RolesPayload>("/api/backend/roles"),
        api<{ options: PermissionOption[] }>("/api/backend/roles/permissions/options"),
      ]);
      setRoles(rolesData);
      setOptions(permData.options ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat data role.");
    } finally {
      setLoading(false);
    }
  }, []);

  useInitialLoad(load);

  function togglePermission(key: string) {
    setForm((cur) => ({
      ...cur,
      permissions: cur.permissions.includes(key)
        ? cur.permissions.filter((p) => p !== key)
        : [...cur.permissions, key],
    }));
  }

  function toggleResource(resource: string, checked: boolean) {
    const keys = options.filter((o) => o.resource === resource).map((o) => o.key);
    setForm((cur) => {
      const without = cur.permissions.filter((p) => !keys.includes(p));
      return { ...cur, permissions: checked ? [...without, ...keys] : without };
    });
  }

  function startEdit(role: RoleRow) {
    setEditingId(role.id);
    setForm({
      key: role.key,
      name: role.name,
      description: role.description ?? "",
      permissions: [...role.permissions],
    });
    setNotice(null);
    setError(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      if (editingId) {
        await api(`/api/backend/roles/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify({
            name: form.name,
            description: form.description || null,
            permissions: form.permissions,
          }),
        });
        setNotice("Role berhasil diperbarui.");
      } else {
        await api("/api/backend/roles", {
          method: "POST",
          body: JSON.stringify({
            key: form.key.trim().toLowerCase(),
            name: form.name,
            description: form.description || null,
            permissions: form.permissions,
          }),
        });
        setNotice("Role berhasil dibuat.");
      }
      setForm(emptyForm);
      setEditingId(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menyimpan role.");
    } finally {
      setSaving(false);
    }
  }

  function requestDelete(role: RoleRow) {
    setError(null);
    setNotice(null);
    setDeleteTarget(role);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    setNotice(null);
    try {
      await api(`/api/backend/roles/${deleteTarget.id}`, { method: "DELETE" });
      if (editingId === deleteTarget.id) cancelEdit();
      setNotice(`Role "${deleteTarget.name}" dihapus.`);
      setDeleteTarget(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menghapus role.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">Pengaturan</p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Izin Peran</h2>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">
          Buat role khusus untuk tenant Anda dan tentukan izin apa saja yang dimiliki role tersebut.
          Role bawaan sistem tetap tersedia dan tidak bisa diubah.
        </p>
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>
      ) : null}
      {notice ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{notice}</div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <Card>
          <CardHeader>
            <CardTitle>{editingId ? "Edit role" : "Buat role baru"}</CardTitle>
            <CardDescription>
              {editingId
                ? "Perbarui nama, deskripsi, atau izin role custom ini."
                : "Key memakai huruf kecil/angka/underscore (contoh: kasir_senior)."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="role-key">Key role</Label>
                  <Input
                    id="role-key"
                    value={form.key}
                    onChange={(e) => setForm((c) => ({ ...c, key: e.target.value }))}
                    placeholder="mis. kasir_senior"
                    disabled={!!editingId}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="role-name">Nama tampilan</Label>
                  <Input
                    id="role-name"
                    value={form.name}
                    onChange={(e) => setForm((c) => ({ ...c, name: e.target.value }))}
                    placeholder="mis. Kasir Senior"
                    required
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="role-desc">Deskripsi (opsional)</Label>
                <Input
                  id="role-desc"
                  value={form.description}
                  onChange={(e) => setForm((c) => ({ ...c, description: e.target.value }))}
                  placeholder="Deskripsi singkat"
                />
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <Label>Izin akses</Label>
                  <span className="text-xs text-slate-500">{form.permissions.length} izin dipilih</span>
                </div>
                <div className="max-h-[420px] overflow-auto rounded-xl border border-slate-200">
                  <table className="min-w-[520px] w-full text-sm">
                    <thead className="sticky top-0 bg-slate-50 text-left text-xs text-slate-500">
                      <tr>
                        <th className="px-3 py-2 font-medium">Resource</th>
                        <th className="px-3 py-2 font-medium whitespace-nowrap">Lihat</th>
                        <th className="px-3 py-2 font-medium whitespace-nowrap">Ubah</th>
                        <th className="px-3 py-2 font-medium whitespace-nowrap">Hapus</th>
                        <th className="px-3 py-2 font-medium whitespace-nowrap">Semua</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {grouped.map(([resource, items]) => {
                        const keys = items.map((i) => i.key);
                        const allChecked = keys.every((k) => form.permissions.includes(k));
                        return (
                          <tr key={resource}>
                            <td className="px-3 py-2 font-medium text-slate-700">{resource}</td>
                            {(["read", "write", "delete"] as const).map((action) => {
                              const opt = items.find((i) => i.action === action);
                              if (!opt) return <td key={action} className="px-3 py-2 text-slate-300">-</td>;
                              return (
                                <td key={action} className="px-3 py-2">
                                  <label className="inline-flex items-center gap-2 text-xs text-slate-600">
                                    <input
                                      type="checkbox"
                                      className="h-4 w-4 rounded border-slate-300"
                                      checked={form.permissions.includes(opt.key)}
                                      onChange={() => togglePermission(opt.key)}
                                    />
                                    <span className="sr-only">{ACTION_LABEL[action]}</span>
                                  </label>
                                </td>
                              );
                            })}
                            <td className="px-3 py-2">
                              <label className="inline-flex items-center gap-2 text-xs text-slate-600">
                                <input
                                  type="checkbox"
                                  className="h-4 w-4 rounded border-slate-300"
                                  checked={allChecked}
                                  onChange={(e) => toggleResource(resource, e.target.checked)}
                                />
                                <span className="sr-only">Semua {resource}</span>
                              </label>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Button type="submit" disabled={saving}>
                  {saving ? "Menyimpan..." : editingId ? "Simpan perubahan" : "Buat role"}
                </Button>
                {editingId ? (
                  <Button type="button" variant="ghost" onClick={cancelEdit} disabled={saving}>
                    Batal
                  </Button>
                ) : null}
              </div>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Role custom</CardTitle>
              <CardDescription>Role yang dibuat untuk tenant ini.</CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <p className="text-sm text-slate-500">Memuat...</p>
              ) : !roles?.custom.length ? (
                <p className="text-sm text-slate-500">Belum ada role custom.</p>
              ) : (
                <div className="space-y-3">
                  {roles.custom.map((role) => (
                    <div key={role.id} className="rounded-xl border border-slate-200 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold text-slate-900">{role.name}</p>
                            <Badge tone="neutral">{role.key}</Badge>
                          </div>
                          {role.description ? (
                            <p className="mt-1 text-sm text-slate-600">{role.description}</p>
                          ) : null}
                          <p className="mt-2 text-xs text-slate-500">{role.permissions.length} izin</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <Button type="button" variant="secondary" size="sm" onClick={() => startEdit(role)}>
                            Edit
                          </Button>
                          <Button type="button" variant="ghost" size="sm" onClick={() => requestDelete(role)}>
                            Hapus
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Role bawaan</CardTitle>
              <CardDescription>Role sistem (read-only) sebagai referensi.</CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <p className="text-sm text-slate-500">Memuat...</p>
              ) : (
                <div className="space-y-3">
                  {(roles?.builtIn ?? []).map((role) => (
                    <div key={role.key} className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-slate-900">{role.name}</p>
                        <Badge tone="info">sistem</Badge>
                      </div>
                      <p className="mt-2 text-xs text-slate-500">
                        {role.permissions.includes("*:*") ? "Akses penuh" : `${role.permissions.length} izin`}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus role?"
        description={
          deleteTarget
            ? `Role "${deleteTarget.name}" (${deleteTarget.key}) akan dihapus. Tindakan ini tidak bisa dibatalkan.`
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
