"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, Eye, Search, ShieldCheck, X } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Select,
} from "@/components/ui";
import { Banner, KpiCard, KpiGrid, PageHeader } from "@/components/layout/page-primitives";
import { formatDateTime } from "@/lib/format";

type AuditAction = "login" | "update" | "suspend" | "activate" | "reset_password" | "impersonate" | "broadcast" | "create" | "delete";
type AuditEntity = "user" | "tenant" | "billing" | "ticket" | "announcement" | "system" | "role" | "settings";

type AuditLog = {
  id: string;
  at: string;
  admin: string;
  action: AuditAction;
  entity: AuditEntity;
  target: string;
  detail: string;
  ip: string;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  meta?: Record<string, unknown> | null;
};

type ApiAuditRow = {
  id: string;
  admin_email: string | null;
  admin_name: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  details: Record<string, unknown> | null;
  ip_address: string | null;
  created_at: string;
};

function mapAction(action: string): AuditAction {
  const a = action.toLowerCase();
  if (a.includes("login")) return "login";
  if (a.includes("impersonat")) return "impersonate";
  if (a.includes("reset_password") || a.includes("reset-password")) return "reset_password";
  if (a.includes("suspend") || a.includes("disable") || a.includes("close")) return "suspend";
  if (a.includes("activate") || a.includes("enable")) return "activate";
  if (a.includes("delete") || a.includes("remove")) return "delete";
  if (a.includes("create")) return "create";
  if (a.includes("broadcast") || a.includes("announce")) return "broadcast";
  return "update";
}

function mapEntity(entityType: string | null): AuditEntity {
  const e = (entityType ?? "").toLowerCase();
  if (e.includes("user")) return "user";
  if (e.includes("tenant")) return "tenant";
  if (e.includes("invoice") || e.includes("subscription") || e.includes("billing") || e.includes("plan") || e.includes("promo")) return "billing";
  if (e.includes("ticket") || e.includes("support")) return "ticket";
  if (e.includes("announcement")) return "announcement";
  if (e.includes("role")) return "role";
  if (e.includes("setting")) return "settings";
  return "system";
}

function mapAudit(row: ApiAuditRow): AuditLog {
  const details = row.details ?? null;
  const detailText =
    details && typeof details === "object"
      ? Object.entries(details)
          .slice(0, 3)
          .map(([k, v]) => `${k}: ${String(v)}`)
          .join(" · ") || row.action
      : row.action;
  return {
    id: row.id,
    at: row.created_at,
    admin: row.admin_name || row.admin_email || "Admin",
    action: mapAction(row.action),
    entity: mapEntity(row.entity_type),
    target: row.entity_id ?? row.entity_type ?? "-",
    detail: detailText,
    ip: row.ip_address ?? "-",
    before: null,
    after: null,
    meta: details,
  };
}

const SEED: AuditLog[] = [
  { id: "l1", at: "2026-05-18T10:12:00+07:00", admin: "Admin Utama", action: "suspend", entity: "user", target: "sari@warungbusari.id", detail: "Menonaktifkan akun pengguna.", ip: "103.21.44.10", before: { status: "active" }, after: { status: "suspended", reason: "Permintaan pemilik" } },
  { id: "l2", at: "2026-05-18T09:45:00+07:00", admin: "Admin Utama", action: "broadcast", entity: "announcement", target: "Semua pengguna", detail: "Mengirim pengumuman pembaruan fitur laporan.", ip: "103.21.44.10", meta: { audience: "all", channel: "in_app" } },
  { id: "l3", at: "2026-05-18T09:10:00+07:00", admin: "Admin Utama", action: "reset_password", entity: "user", target: "dimas@laundrycepat.id", detail: "Mengirim tautan reset password.", ip: "103.21.44.10" },
  { id: "l4", at: "2026-05-17T16:30:00+07:00", admin: "Admin Support", action: "impersonate", entity: "user", target: "rani@kopisenja.id", detail: "Login sebagai user untuk investigasi tiket TCK-1042.", ip: "36.72.10.5", meta: { ticket: "TCK-1042" } },
  { id: "l5", at: "2026-05-17T14:05:00+07:00", admin: "Admin Support", action: "update", entity: "ticket", target: "TCK-1039", detail: "Mengubah status tiket menjadi diproses.", ip: "36.72.10.5", before: { status: "open", assignee: null }, after: { status: "in_progress", assignee: "Admin Support" } },
  { id: "l6", at: "2026-05-17T08:00:00+07:00", admin: "Admin Utama", action: "activate", entity: "tenant", target: "Toko Berkah", detail: "Mengaktifkan kembali tenant.", ip: "103.21.44.10", before: { status: "suspended" }, after: { status: "active" } },
  { id: "l7", at: "2026-05-16T11:20:00+07:00", admin: "Admin Utama", action: "login", entity: "system", target: "Console admin", detail: "Login admin berhasil.", ip: "103.21.44.10" },
  { id: "l8", at: "2026-05-16T09:00:00+07:00", admin: "Admin Utama", action: "update", entity: "settings", target: "Platform config", detail: "Memperbarui konfigurasi feature flags.", ip: "103.21.44.10", before: { "feature.flags.reports_v2": false }, after: { "feature.flags.reports_v2": true } },
];

const actionLabel: Record<AuditAction, string> = {
  login: "Login",
  update: "Update",
  suspend: "Suspend",
  activate: "Aktifkan",
  reset_password: "Reset password",
  impersonate: "Impersonasi",
  broadcast: "Broadcast",
  create: "Buat",
  delete: "Hapus",
};

function actionTone(action: AuditAction) {
  if (action === "suspend" || action === "delete") return "danger" as const;
  if (action === "activate" || action === "create") return "success" as const;
  if (action === "impersonate") return "warning" as const;
  if (action === "broadcast") return "info" as const;
  return "neutral" as const;
}

function toCsvValue(value: unknown) {
  const s = value == null ? "" : String(value);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function downloadCsv(rows: AuditLog[]) {
  const header = ["Waktu", "Admin", "Aksi", "Entitas", "Target", "Detail", "IP", "Before", "After", "Meta"];
  const lines = [header.join(",")];
  for (const row of rows) {
    lines.push([
      row.at,
      row.admin,
      actionLabel[row.action],
      row.entity,
      row.target,
      row.detail,
      row.ip,
      row.before ? JSON.stringify(row.before) : "",
      row.after ? JSON.stringify(row.after) : "",
      row.meta ? JSON.stringify(row.meta) : "",
    ].map(toCsvValue).join(","));
  }
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

async function tryFetchAudit(): Promise<AuditLog[] | null> {
  try {
    const res = await fetch("/api/backend/platform/audit?limit=200", { cache: "no-store", credentials: "include" });
    if (!res.ok) return null;
    const payload = (await res.json()) as { data?: ApiAuditRow[] };
    return Array.isArray(payload.data) ? payload.data.map(mapAudit) : null;
  } catch {
    return null;
  }
}

function JsonBlock({ label, value }: { label: string; value: Record<string, unknown> | null | undefined }) {
  return (
    <div>
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <pre className="overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">{value && Object.keys(value).length > 0 ? JSON.stringify(value, null, 2) : "—"}</pre>
    </div>
  );
}

export default function AuditPage() {
  const [logs, setLogs] = useState<AuditLog[]>(SEED);
  const [source, setSource] = useState<"demo" | "api">("demo");
  const [query, setQuery] = useState("");
  const [action, setAction] = useState<"all" | AuditAction>("all");
  const [entity, setEntity] = useState<"all" | AuditEntity>("all");
  const [selected, setSelected] = useState<AuditLog | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      const data = await tryFetchAudit();
      if (!active || !data || data.length === 0) return;
      setLogs(data);
      setSource("api");
    })();
    return () => { active = false; };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((log) => {
      const matchQuery = !q || `${log.admin} ${log.target} ${log.detail} ${log.ip} ${log.entity} ${log.action}`.toLowerCase().includes(q);
      const matchAction = action === "all" || log.action === action;
      const matchEntity = entity === "all" || log.entity === entity;
      return matchQuery && matchAction && matchEntity;
    });
  }, [logs, query, action, entity]);

  const today = new Date().toDateString();
  const sensitiveCount = logs.filter((log) => log.action === "suspend" || log.action === "delete" || log.action === "impersonate").length;
  const todayCount = logs.filter((log) => new Date(log.at).toDateString() === today).length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Keamanan & audit"
        title="Audit admin"
        description="Lacak aksi admin, lihat detail perubahan, dan export log untuk kebutuhan audit."
        actions={
          <Button type="button" variant="secondary" onClick={() => downloadCsv(filtered)}>
            <Download className="h-4 w-4" /> Export CSV
          </Button>
        }
      />

      {source === "demo" ? (
        <Banner tone="warning">Data contoh karena backend belum bisa dihubungi.</Banner>
      ) : null}

      <KpiGrid className="sm:grid-cols-3 xl:grid-cols-3">
        <KpiCard label="Total log" value={logs.length} icon={<ShieldCheck className="h-5 w-5" />} />
        <KpiCard label="Hari ini" value={todayCount} icon={<ShieldCheck className="h-5 w-5" />} tone="sky" />
        <KpiCard label="Aksi sensitif" value={sensitiveCount} icon={<ShieldCheck className="h-5 w-5" />} tone="rose" />
      </KpiGrid>

      <Card>
        <CardHeader className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <CardTitle className="flex items-center gap-2"><ShieldCheck className="h-4 w-4" /> Log aktivitas admin</CardTitle>
            <Badge tone="neutral">{filtered.length} log</Badge>
          </div>
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_180px_180px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input className="pl-9" placeholder="Cari admin, target, detail, IP..." value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            <Select value={action} onChange={(e) => setAction(e.target.value as "all" | AuditAction)} aria-label="Filter aksi">
              <option value="all">Semua aksi</option>
              {Object.entries(actionLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
            <Select value={entity} onChange={(e) => setEntity(e.target.value as "all" | AuditEntity)} aria-label="Filter entitas">
              <option value="all">Semua entitas</option>
              {["user","tenant","billing","ticket","announcement","system","role","settings"].map((e) => <option key={e} value={e}>{e}</option>)}
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {filtered.length === 0 ? (
            <EmptyState icon={<ShieldCheck className="h-6 w-6" />} title="Tidak ada log" description="Coba ubah filter pencarian." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                    <th className="py-3 pr-3">Waktu</th>
                    <th className="py-3 pr-3">Admin</th>
                    <th className="py-3 pr-3">Aksi</th>
                    <th className="py-3 pr-3">Entitas</th>
                    <th className="py-3 pr-3">Target</th>
                    <th className="py-3 pr-3">IP</th>
                    <th className="py-3 text-right">Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/60">
                      <td className="py-3.5 pr-3 text-slate-600">{formatDateTime(log.at)}</td>
                      <td className="py-3.5 pr-3 font-medium text-slate-900">{log.admin}</td>
                      <td className="py-3.5 pr-3"><Badge tone={actionTone(log.action)}>{actionLabel[log.action]}</Badge></td>
                      <td className="py-3.5 pr-3 text-slate-600">{log.entity}</td>
                      <td className="py-3.5 pr-3 text-slate-700">{log.target}</td>
                      <td className="py-3.5 pr-3 font-mono text-xs text-slate-500">{log.ip}</td>
                      <td className="py-3.5 text-right">
                        <button type="button" onClick={() => setSelected(log)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                          <Eye className="h-3.5 w-3.5" /> Lihat
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {selected ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" role="dialog" aria-modal="true" aria-label="Detail audit log">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
              <div>
                <p className="text-lg font-semibold text-slate-900">Detail perubahan</p>
                <p className="mt-1 text-sm text-slate-500">{formatDateTime(selected.at)} · {selected.admin}</p>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100" aria-label="Tutup">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-4 px-5 py-4">
              <div className="flex flex-wrap gap-2">
                <Badge tone={actionTone(selected.action)}>{actionLabel[selected.action]}</Badge>
                <Badge tone="neutral">{selected.entity}</Badge>
                <Badge tone="neutral">IP: {selected.ip}</Badge>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Target</p><p className="mt-1 text-sm text-slate-900">{selected.target}</p></div>
                <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Ringkasan</p><p className="mt-1 text-sm text-slate-700">{selected.detail}</p></div>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <JsonBlock label="Before" value={selected.before} />
                <JsonBlock label="After" value={selected.after} />
              </div>
              <JsonBlock label="Metadata" value={selected.meta} />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
