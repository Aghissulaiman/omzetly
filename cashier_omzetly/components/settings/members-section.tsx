"use client";

import { useCallback, useState } from "react";
import { UserPlus, Users } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Label,
  Select,
  Skeleton,
} from "@/components/ui";
import { apiGet, apiSend } from "@/lib/api/browser";
import { errorMessage } from "@/lib/errors";
import { roleLabel } from "@/lib/format";
import { normalizeRows } from "@/lib/modules/normalize";
import { useInitialLoad } from "@/lib/use-initial-load";

type MemberRow = {
  display_name?: string | null;
  displayName?: string | null;
  email?: string | null;
  role?: string | null;
  status?: string | null;
};

function memberName(member: MemberRow) {
  return member.display_name || member.displayName || "Tanpa nama";
}

function statusTone(status?: string | null) {
  const normalized = (status ?? "").toLowerCase();
  if (["active", "aktif"].includes(normalized)) return "success" as const;
  if (["invited", "pending"].includes(normalized)) return "warning" as const;
  if (["inactive", "suspended", "revoked"].includes(normalized)) return "danger" as const;
  return "neutral" as const;
}

export function MembersSection() {
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [form, setForm] = useState({ displayName: "", email: "", password: "", role: "cashier" });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const envelope = await apiGet<MemberRow[]>("/tenants/members");
      setMembers(normalizeRows<MemberRow>(envelope.data));
    } catch (cause) {
      setError(errorMessage(cause, "Gagal memuat anggota tenant."));
    } finally {
      setLoading(false);
    }
  }, []);

  useInitialLoad(load);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await apiSend("/tenants/members", "POST", {
        displayName: form.displayName.trim(),
        email: form.email.trim(),
        password: form.password,
        role: form.role,
      });
      setNotice("Anggota berhasil ditambahkan. Akun ini bisa login dan melihat data tenant yang sama (sesuai izin peran).");
      setForm({ displayName: "", email: "", password: "", role: "cashier" });
      setShowForm(false);
      await load();
    } catch (cause) {
      setError(errorMessage(cause, "Gagal menambah anggota."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-4 w-4 text-slate-500" aria-hidden="true" />
              Anggota tenant
            </CardTitle>
            <CardDescription>
              Tambah anggota di bawah akun/tenant ini. Anggota yang ditambahkan akan masuk ke tenant yang sama (data tidak kosong), dengan akses sesuai peran.
            </CardDescription>
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={() => void load()} disabled={loading}>
              {loading ? "Memuat..." : "Segarkan"}
            </Button>
            <Button type="button" size="sm" onClick={() => setShowForm((v) => !v)}>
              <UserPlus className="mr-1.5 h-4 w-4" />
              {showForm ? "Tutup" : "Tambah anggota"}
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {notice ? <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{notice}</div> : null}
        {error ? <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}

        {showForm ? (
          <form onSubmit={handleCreate} className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="member-name">Nama anggota</Label>
              <Input id="member-name" value={form.displayName} onChange={(e) => setForm((c) => ({ ...c, displayName: e.target.value }))} placeholder="Nama lengkap" required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="member-email">Email</Label>
              <Input id="member-email" type="email" value={form.email} onChange={(e) => setForm((c) => ({ ...c, email: e.target.value }))} placeholder="email@contoh.com" required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="member-password">Password</Label>
              <Input id="member-password" type="password" value={form.password} onChange={(e) => setForm((c) => ({ ...c, password: e.target.value }))} placeholder="Minimal 6 karakter" minLength={6} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="member-role">Peran</Label>
              <Select id="member-role" value={form.role} onChange={(e) => setForm((c) => ({ ...c, role: e.target.value }))}>
                <option value="cashier">Kasir</option>
                <option value="manager">Manager</option>
                <option value="admin">Admin</option>
                <option value="inventory">Inventory</option>
                <option value="kitchen">Kitchen</option>
                <option value="viewer">Viewer</option>
              </Select>
            </div>
            <div className="sm:col-span-2 flex flex-wrap items-center gap-2 pt-1">
              <Button type="submit" disabled={saving}>{saving ? "Menyimpan..." : "Simpan anggota"}</Button>
              <p className="text-xs text-slate-500">Anggota akan dibuat di bawah tenant/owner ini (bukan workspace baru).</p>
            </div>
          </form>
        ) : null}

        {loading && members.length === 0 ? (
          <div className="space-y-2">{[0, 1, 2].map((key) => <Skeleton key={key} className="h-12 w-full" />)}</div>
        ) : members.length === 0 ? (
          <EmptyState icon={<Users className="h-6 w-6" />} title="Belum ada anggota" description="Tambahkan anggota agar bisa login ke tenant ini dengan akses sesuai peran." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                  <th className="py-2 pr-3">Nama anggota</th>
                  <th className="py-2 pr-3">Email</th>
                  <th className="py-2 pr-3">Peran</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {members.map((member, index) => (
                  <tr key={`${member.email ?? "member"}-${index}`}>
                    <td className="py-3 pr-3 font-medium text-slate-900">{memberName(member)}</td>
                    <td className="py-3 pr-3 text-slate-600">{member.email || "—"}</td>
                    <td className="py-3 pr-3"><Badge tone="info">{member.role ? roleLabel(member.role) : "—"}</Badge></td>
                    <td className="py-3"><Badge tone={statusTone(member.status)}>{member.status || "—"}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-xs text-slate-500">
              Menampilkan {members.length} anggota. Anggota login dengan email/password ini dan akan masuk ke tenant yang sama.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
