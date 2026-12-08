"use client";

import Link from "next/link";
import type { Route } from "next";
import { useMemo, useState } from "react";
import { Search, UserCheck, Users, UserX } from "lucide-react";
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
} from "@/components/ui";
import { formatDate } from "@/lib/format";
import { usersSeed, type UserStatus } from "@/lib/admin/accounts";

function roleBadge(role: string) {
  if (role === "owner") return <Badge tone="info">Owner</Badge>;
  if (role === "admin") return <Badge tone="info">Admin</Badge>;
  if (role === "cashier") return <Badge tone="neutral">Kasir</Badge>;
  return <Badge tone="neutral">{role}</Badge>;
}

function statusBadge(status: UserStatus) {
  return status === "active" ? <Badge tone="success">Aktif</Badge> : <Badge tone="danger">Suspend</Badge>;
}

export default function AccountsPage() {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | UserStatus>("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return usersSeed.filter((user) => {
      const matchQuery = !q || `${user.name} ${user.email} ${user.business} ${user.role}`.toLowerCase().includes(q);
      const matchStatus = status === "all" || user.status === status;
      return matchQuery && matchStatus;
    });
  }, [query, status]);

  const active = usersSeed.filter((u) => u.status === "active").length;
  const suspended = usersSeed.filter((u) => u.status === "suspended").length;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">Akun & Akses</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">User & bisnis</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">
          Daftar akun dipisah dari halaman detail agar pengelolaan user lebih jelas.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center gap-4 pt-5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <Users className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Total user</p>
              <p className="mt-0.5 text-2xl font-bold text-slate-900">{usersSeed.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 pt-5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <UserCheck className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Aktif</p>
              <p className="mt-0.5 text-2xl font-bold text-slate-900">{active}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 pt-5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <UserX className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Suspend</p>
              <p className="mt-0.5 text-2xl font-bold text-slate-900">{suspended}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Daftar pengguna</CardTitle>
              <p className="mt-1 text-sm text-slate-500">Klik detail untuk melihat profil dan aksi akun.</p>
            </div>
            <Badge tone="info">{filtered.length} pengguna</Badge>
          </div>
          <div className="grid gap-2 sm:grid-cols-[1fr_220px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari nama, email, bisnis..."
                className="pl-9"
                aria-label="Cari pengguna"
              />
            </div>
            <select
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              value={status}
              onChange={(e) => setStatus(e.target.value as "all" | UserStatus)}
              aria-label="Filter status user"
            >
              <option value="all">Semua status</option>
              <option value="active">Aktif</option>
              <option value="suspended">Suspend</option>
            </select>
          </div>
        </CardHeader>
        <CardContent>
          {filtered.length === 0 ? (
            <EmptyState
              icon={<Search className="h-6 w-6" />}
              title="Pengguna tidak ditemukan"
              description="Coba ubah pencarian atau filter status."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                    <th className="py-2 pr-3">Pengguna</th>
                    <th className="py-2 pr-3">Bisnis</th>
                    <th className="py-2 pr-3">Peran</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3">Login terakhir</th>
                    <th className="py-2 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((user) => (
                    <tr key={user.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-3">
                        <p className="font-medium text-slate-900">{user.name}</p>
                        <p className="text-xs text-slate-500">{user.email}</p>
                      </td>
                      <td className="py-3 pr-3 text-slate-700">{user.business}</td>
                      <td className="py-3 pr-3">{roleBadge(user.role)}</td>
                      <td className="py-3 pr-3">{statusBadge(user.status)}</td>
                      <td className="py-3 pr-3 text-slate-500">{formatDate(user.lastLogin)}</td>
                      <td className="py-3 text-right">
                        <Link
                          href={`/accounts/${user.id}` as Route}
                          className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 hover:text-slate-950"
                        >
                          Lihat detail
                        </Link>
                      </td>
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
