"use client";

import { useMemo, useState } from "react";
import { Building2, Search } from "lucide-react";
import { Badge, Card, CardContent, CardHeader, CardTitle, EmptyState, Input } from "@/components/ui";
import { formatDate, formatNumber } from "@/lib/format";

type TenantRow = {
  id: string;
  name: string;
  owner: string;
  plan: "Free" | "Basic" | "Pro";
  status: "active" | "trial" | "suspended";
  users: number;
  branches: number;
  createdAt: string;
};

const tenants: TenantRow[] = [
  { id: "t1", name: "Kopi Senja", owner: "Rani Putri", plan: "Pro", status: "active", users: 5, branches: 2, createdAt: "2025-11-02" },
  { id: "t2", name: "Warung Bu Sari", owner: "Sari Dewi", plan: "Basic", status: "active", users: 2, branches: 1, createdAt: "2025-12-15" },
  { id: "t3", name: "Laundry Cepat", owner: "Dimas Arya", plan: "Pro", status: "trial", users: 3, branches: 1, createdAt: "2026-05-10" },
  { id: "t4", name: "Toko Berkah", owner: "Ahmad Fauzi", plan: "Basic", status: "active", users: 2, branches: 1, createdAt: "2026-01-08" },
  { id: "t5", name: "Snack Corner", owner: "Nadia Lestari", plan: "Free", status: "suspended", users: 1, branches: 1, createdAt: "2026-03-21" },
  { id: "t6", name: "Barber Bros", owner: "Fikri Ramadhan", plan: "Basic", status: "active", users: 4, branches: 2, createdAt: "2026-02-11" },
];

function statusBadge(status: TenantRow["status"]) {
  if (status === "active") return <Badge tone="success">Aktif</Badge>;
  if (status === "trial") return <Badge tone="info">Trial</Badge>;
  return <Badge tone="danger">Suspend</Badge>;
}

export default function TenantsPage() {
  const [query, setQuery] = useState("");
  const [plan, setPlan] = useState("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tenants.filter((t) => {
      const matchQuery = !q || `${t.name} ${t.owner}`.toLowerCase().includes(q);
      const matchPlan = plan === "all" || t.plan === plan;
      return matchQuery && matchPlan;
    });
  }, [query, plan]);

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
          Akun & Akses
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Daftar toko</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">
          Lihat seluruh tenant/bisnis yang terdaftar beserta paket dan statusnya.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Total toko</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{formatNumber(tenants.length)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Aktif</p>
            <p className="mt-1 text-2xl font-bold text-emerald-700">
              {formatNumber(tenants.filter((t) => t.status === "active").length)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Trial</p>
            <p className="mt-1 text-2xl font-bold text-brand-700">
              {formatNumber(tenants.filter((t) => t.status === "trial").length)}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle>Semua tenant</CardTitle>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari toko / owner..."
                  className="pl-9"
                  aria-label="Cari toko"
                />
              </div>
              <select
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                value={plan}
                onChange={(e) => setPlan(e.target.value)}
                aria-label="Filter paket"
              >
                <option value="all">Semua paket</option>
                <option value="Free">Free</option>
                <option value="Basic">Basic</option>
                <option value="Pro">Pro</option>
              </select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {filtered.length === 0 ? (
            <EmptyState
              icon={<Building2 className="h-6 w-6" />}
              title="Toko tidak ditemukan"
              description="Coba ubah pencarian atau filter paket."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                    <th className="py-2 pr-3">Toko</th>
                    <th className="py-2 pr-3">Owner</th>
                    <th className="py-2 pr-3">Paket</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3 text-right">User</th>
                    <th className="py-2 pr-3 text-right">Cabang</th>
                    <th className="py-2 text-right">Dibuat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((tenant) => (
                    <tr key={tenant.id}>
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                            <Building2 className="h-4 w-4" />
                          </span>
                          <span className="font-medium text-slate-900">{tenant.name}</span>
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-600">{tenant.owner}</td>
                      <td className="py-2.5 pr-3">
                        <Badge tone={tenant.plan === "Pro" ? "info" : "neutral"}>{tenant.plan}</Badge>
                      </td>
                      <td className="py-2.5 pr-3">{statusBadge(tenant.status)}</td>
                      <td className="py-2.5 pr-3 text-right text-slate-700">{formatNumber(tenant.users)}</td>
                      <td className="py-2.5 pr-3 text-right text-slate-700">{formatNumber(tenant.branches)}</td>
                      <td className="py-2.5 text-right text-slate-500">{formatDate(tenant.createdAt)}</td>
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
