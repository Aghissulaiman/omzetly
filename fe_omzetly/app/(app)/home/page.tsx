"use client";

import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  Building2,
  CreditCard,
  MessageSquareWarning,
  TrendingUp,
  Users,
} from "lucide-react";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { formatCurrency, formatDate, formatNumber } from "@/lib/format";

type Range = "7d" | "30d" | "90d";

const growthByRange: Record<Range, { label: string; users: number; gmv: number }[]> = {
  "7d": [
    { label: "Sen", users: 12, gmv: 4200000 },
    { label: "Sel", users: 18, gmv: 5100000 },
    { label: "Rab", users: 15, gmv: 4800000 },
    { label: "Kam", users: 22, gmv: 7200000 },
    { label: "Jum", users: 27, gmv: 8300000 },
    { label: "Sab", users: 19, gmv: 6100000 },
    { label: "Min", users: 14, gmv: 3900000 },
  ],
  "30d": [
    { label: "Mg 1", users: 84, gmv: 28500000 },
    { label: "Mg 2", users: 102, gmv: 34200000 },
    { label: "Mg 3", users: 96, gmv: 31800000 },
    { label: "Mg 4", users: 131, gmv: 45600000 },
  ],
  "90d": [
    { label: "Jan", users: 280, gmv: 92000000 },
    { label: "Feb", users: 340, gmv: 118000000 },
    { label: "Mar", users: 413, gmv: 140100000 },
  ],
};

const recentTenants = [
  { name: "Kopi Senja", owner: "Rani Putri", plan: "Pro", status: "aktif", joinedAt: "2026-05-18" },
  { name: "Warung Bu Sari", owner: "Sari Dewi", plan: "Basic", status: "aktif", joinedAt: "2026-05-17" },
  { name: "Laundry Cepat", owner: "Dimas Arya", plan: "Pro", status: "trial", joinedAt: "2026-05-16" },
  { name: "Toko Berkah", owner: "Ahmad Fauzi", plan: "Basic", status: "aktif", joinedAt: "2026-05-15" },
  { name: "Snack Corner", owner: "Nadia Lestari", plan: "Free", status: "pending", joinedAt: "2026-05-14" },
];

const openTickets = [
  { id: "TCK-1042", tenant: "Kopi Senja", category: "Pembayaran", status: "open", createdAt: "2026-05-18" },
  { id: "TCK-1041", tenant: "Laundry Cepat", category: "Akun", status: "in_progress", createdAt: "2026-05-18" },
  { id: "TCK-1039", tenant: "Toko Berkah", category: "Bug", status: "open", createdAt: "2026-05-17" },
];

function statusBadge(status: string) {
  if (status === "aktif") return <Badge tone="success">Aktif</Badge>;
  if (status === "trial") return <Badge tone="info">Trial</Badge>;
  if (status === "pending") return <Badge tone="warning">Pending</Badge>;
  return <Badge tone="neutral">{status}</Badge>;
}

function ticketBadge(status: string) {
  if (status === "open") return <Badge tone="warning">Open</Badge>;
  if (status === "in_progress") return <Badge tone="info">Diproses</Badge>;
  if (status === "resolved") return <Badge tone="success">Selesai</Badge>;
  return <Badge tone="neutral">{status}</Badge>;
}

export default function HomePage() {
  const [range, setRange] = useState<Range>("30d");
  const points = growthByRange[range];
  const maxGmv = Math.max(...points.map((p) => p.gmv), 1);

  const totals = useMemo(() => {
    const users = points.reduce((s, p) => s + p.users, 0);
    const gmv = points.reduce((s, p) => s + p.gmv, 0);
    return { users, gmv };
  }, [points]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
            Overview & Analitik
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Ringkasan platform
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Pantau pertumbuhan pengguna, transaksi, dan kesehatan layanan Omzetly.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="range" className="text-sm text-slate-600">Periode</label>
          <select
            id="range"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            value={range}
            onChange={(e) => setRange(e.target.value as Range)}
          >
            <option value="7d">7 hari</option>
            <option value="30d">30 hari</option>
            <option value="90d">90 hari</option>
          </select>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Total pengguna</p>
                <p className="mt-1 break-words text-2xl font-bold leading-tight text-slate-900">{formatNumber(1284 + totals.users)}</p>
                <p className="mt-1 inline-flex flex-wrap items-center gap-1 text-xs text-emerald-600">
                  <ArrowUpRight className="h-3.5 w-3.5" /> +{formatNumber(totals.users)} periode ini
                </p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                <Users className="h-5 w-5" />
              </span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">GMV</p>
                <p className="mt-1 break-words text-2xl font-bold leading-tight text-brand-700">{formatCurrency(totals.gmv)}</p>
                <p className="mt-1 text-xs text-slate-500">Gross merchandise value</p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <TrendingUp className="h-5 w-5" />
              </span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">MRR</p>
                <p className="mt-1 break-words text-2xl font-bold leading-tight text-slate-900">{formatCurrency(48750000)}</p>
                <p className="mt-1 inline-flex flex-wrap items-center gap-1 text-xs text-emerald-600">
                  <ArrowUpRight className="h-3.5 w-3.5" /> +6,2% dari bulan lalu
                </p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <CreditCard className="h-5 w-5" />
              </span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Bisnis aktif</p>
                <p className="mt-1 break-words text-2xl font-bold leading-tight text-slate-900">{formatNumber(326)}</p>
                <p className="mt-1 text-xs text-slate-500">12 menunggu verifikasi</p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                <Building2 className="h-5 w-5" />
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.35fr_0.65fr]">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <div>
                <CardTitle>Pertumbuhan harian</CardTitle>
                <p className="mt-1 text-sm text-slate-500">Pengguna baru dan GMV per periode.</p>
              </div>
              <Badge tone="info">{points.length} titik data</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {points.map((point) => {
                const width = Math.max(6, Math.round((point.gmv / maxGmv) * 100));
                return (
                  <div key={point.label} className="grid grid-cols-[44px_minmax(0,1fr)_88px] items-center gap-3 sm:grid-cols-[52px_minmax(0,1fr)_120px]">
                    <span className="text-xs font-medium text-slate-500">{point.label}</span>
                    <div className="h-3 rounded-full bg-slate-100">
                      <div
                        className="h-3 rounded-full bg-brand-500"
                        style={{ width: `${width}%` }}
                        aria-hidden="true"
                      />
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-semibold text-slate-800">{formatCurrency(point.gmv)}</p>
                      <p className="text-[11px] text-slate-500">+{point.users} user</p>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-5 flex items-center gap-4 text-xs text-slate-500">
              <span className="inline-flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-brand-500" /> GMV
              </span>
              <span>Total GMV: <span className="font-medium text-slate-700">{formatCurrency(totals.gmv)}</span></span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <CardTitle>Tiket perlu perhatian</CardTitle>
              <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                <MessageSquareWarning className="h-4 w-4" /> {openTickets.length} open
              </span>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {openTickets.map((ticket) => (
              <div key={ticket.id} className="rounded-xl border border-slate-200 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900">{ticket.id}</p>
                    <p className="mt-0.5 truncate text-xs text-slate-500">{ticket.tenant} · {ticket.category}</p>
                  </div>
                  {ticketBadge(ticket.status)}
                </div>
                <p className="mt-2 text-[11px] text-slate-400">{formatDate(ticket.createdAt)}</p>
              </div>
            ))}
            <a
              href="/tickets"
              className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:text-brand-700"
            >
              Lihat semua tiket <ArrowUpRight className="h-4 w-4" />
            </a>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <div>
              <CardTitle>Bisnis terbaru</CardTitle>
              <p className="mt-1 text-sm text-slate-500">Pendaftaran tenant terbaru di platform.</p>
            </div>
            <Badge tone="neutral">{recentTenants.length} tenant</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                  <th className="py-2 pr-3">Bisnis</th>
                  <th className="py-2 pr-3">Owner</th>
                  <th className="py-2 pr-3">Paket</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Bergabung</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentTenants.map((tenant) => (
                  <tr key={tenant.name}>
                    <td className="py-2.5 pr-3 font-medium text-slate-900">{tenant.name}</td>
                    <td className="py-2.5 pr-3 text-slate-600">{tenant.owner}</td>
                    <td className="py-2.5 pr-3">
                      <Badge tone={tenant.plan === "Pro" ? "info" : "neutral"}>{tenant.plan}</Badge>
                    </td>
                    <td className="py-2.5 pr-3">{statusBadge(tenant.status)}</td>
                    <td className="py-2.5 text-right text-slate-500">{formatDate(tenant.joinedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
