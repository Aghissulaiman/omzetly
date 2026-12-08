"use client";

import { useMemo, useState } from "react";
import { Search, ShieldCheck } from "lucide-react";
import { Badge, Card, CardContent, CardHeader, CardTitle, EmptyState, Input } from "@/components/ui";
import { formatDateTime } from "@/lib/format";

type AuditLog = {
  id: string;
  at: string;
  admin: string;
  action: "login" | "update" | "suspend" | "activate" | "reset_password" | "impersonate" | "broadcast";
  entity: "user" | "tenant" | "billing" | "ticket" | "announcement" | "system";
  target: string;
  detail: string;
  ip: string;
};

const logs: AuditLog[] = [
  { id: "l1", at: "2026-05-18T10:12:00+07:00", admin: "Admin Utama", action: "suspend", entity: "user", target: "sari@warungbusari.id", detail: "Menonaktifkan akun pengguna.", ip: "103.21.44.10" },
  { id: "l2", at: "2026-05-18T09:45:00+07:00", admin: "Admin Utama", action: "broadcast", entity: "announcement", target: "Semua pengguna", detail: "Mengirim pengumuman pembaruan fitur laporan.", ip: "103.21.44.10" },
  { id: "l3", at: "2026-05-18T09:10:00+07:00", admin: "Admin Utama", action: "reset_password", entity: "user", target: "dimas@laundrycepat.id", detail: "Mengirim tautan reset password.", ip: "103.21.44.10" },
  { id: "l4", at: "2026-05-17T16:30:00+07:00", admin: "Admin Support", action: "impersonate", entity: "user", target: "rani@kopisenja.id", detail: "Login sebagai user untuk investigasi tiket TCK-1042.", ip: "36.72.10.5" },
  { id: "l5", at: "2026-05-17T14:05:00+07:00", admin: "Admin Support", action: "update", entity: "ticket", target: "TCK-1039", detail: "Mengubah status tiket menjadi diproses.", ip: "36.72.10.5" },
  { id: "l6", at: "2026-05-17T08:00:00+07:00", admin: "Admin Utama", action: "activate", entity: "tenant", target: "Toko Berkah", detail: "Mengaktifkan kembali tenant.", ip: "103.21.44.10" },
  { id: "l7", at: "2026-05-16T11:20:00+07:00", admin: "Admin Utama", action: "login", entity: "system", target: "Console admin", detail: "Login admin berhasil.", ip: "103.21.44.10" },
];

const actionLabel: Record<AuditLog["action"], string> = {
  login: "Login",
  update: "Update",
  suspend: "Suspend",
  activate: "Aktifkan",
  reset_password: "Reset password",
  impersonate: "Impersonasi",
  broadcast: "Broadcast",
};

function actionBadge(action: AuditLog["action"]) {
  if (action === "suspend") return <Badge tone="danger">{actionLabel[action]}</Badge>;
  if (action === "activate") return <Badge tone="success">{actionLabel[action]}</Badge>;
  if (action === "impersonate") return <Badge tone="warning">{actionLabel[action]}</Badge>;
  if (action === "broadcast") return <Badge tone="info">{actionLabel[action]}</Badge>;
  return <Badge tone="neutral">{actionLabel[action]}</Badge>;
}

export default function AuditPage() {
  const [query, setQuery] = useState("");
  const [action, setAction] = useState<"all" | AuditLog["action"]>("all");
  const [entity, setEntity] = useState<"all" | AuditLog["entity"]>("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((log) => {
      const matchQuery =
        !q || `${log.admin} ${log.target} ${log.detail} ${log.ip}`.toLowerCase().includes(q);
      const matchAction = action === "all" || log.action === action;
      const matchEntity = entity === "all" || log.entity === entity;
      return matchQuery && matchAction && matchEntity;
    });
  }, [query, action, entity]);

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
          Keamanan & Audit
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Audit log admin</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">
          Riwayat aktivitas admin untuk memantau perubahan penting di platform.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Total aktivitas</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{logs.length}</p>
            <p className="mt-1 text-xs text-slate-500">Periode contoh</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Aksi sensitif</p>
            <p className="mt-1 text-2xl font-bold text-amber-700">
              {logs.filter((l) => ["suspend", "reset_password", "impersonate"].includes(l.action)).length}
            </p>
            <p className="mt-1 text-xs text-slate-500">Suspend / reset / impersonasi</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Admin aktif</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {new Set(logs.map((l) => l.admin)).size}
            </p>
            <p className="mt-1 text-xs text-slate-500">Melakukan aktivitas</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="space-y-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-slate-500" />
              <CardTitle>Riwayat aktivitas</CardTitle>
            </div>
            <div className="grid gap-2 sm:grid-cols-3 lg:w-[620px]">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari admin / target..."
                  className="pl-9"
                  aria-label="Cari audit log"
                />
              </div>
              <select
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                value={action}
                onChange={(e) => setAction(e.target.value as "all" | AuditLog["action"])}
                aria-label="Filter action"
              >
                <option value="all">Semua action</option>
                <option value="login">Login</option>
                <option value="update">Update</option>
                <option value="suspend">Suspend</option>
                <option value="activate">Aktifkan</option>
                <option value="reset_password">Reset password</option>
                <option value="impersonate">Impersonasi</option>
                <option value="broadcast">Broadcast</option>
              </select>
              <select
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                value={entity}
                onChange={(e) => setEntity(e.target.value as "all" | AuditLog["entity"])}
                aria-label="Filter entitas"
              >
                <option value="all">Semua entitas</option>
                <option value="user">User</option>
                <option value="tenant">Tenant</option>
                <option value="billing">Billing</option>
                <option value="ticket">Ticket</option>
                <option value="announcement">Announcement</option>
                <option value="system">System</option>
              </select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {filtered.length === 0 ? (
            <EmptyState
              icon={<ShieldCheck className="h-6 w-6" />}
              title="Tidak ada aktivitas"
              description="Tidak ada log yang cocok dengan filter."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                    <th className="py-2 pr-3">Waktu</th>
                    <th className="py-2 pr-3">Admin</th>
                    <th className="py-2 pr-3">Action</th>
                    <th className="py-2 pr-3">Entitas</th>
                    <th className="py-2 pr-3">Target</th>
                    <th className="py-2 pr-3">Detail</th>
                    <th className="py-2 text-right">IP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((log) => (
                    <tr key={log.id} className="align-top">
                      <td className="py-3 pr-3 whitespace-nowrap text-slate-500">{formatDateTime(log.at)}</td>
                      <td className="py-3 pr-3 font-medium text-slate-900">{log.admin}</td>
                      <td className="py-3 pr-3">{actionBadge(log.action)}</td>
                      <td className="py-3 pr-3">
                        <Badge tone="neutral">{log.entity}</Badge>
                      </td>
                      <td className="py-3 pr-3 text-slate-700">{log.target}</td>
                      <td className="py-3 pr-3 text-slate-600">{log.detail}</td>
                      <td className="py-3 text-right font-mono text-xs text-slate-500">{log.ip}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
