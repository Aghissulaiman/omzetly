"use client";

import Link from "next/link";
import type { Route } from "next";
import { useMemo, useState } from "react";
import {
  CircleAlert,
  Clock3,
  MessageSquareWarning,
  Search,
  Ticket,
} from "lucide-react";
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
} from "@/components/ui";
import { formatDateTime } from "@/lib/format";
import {
  ticketPriorityLabel,
  ticketPriorityTone,
  ticketStatusLabel,
  ticketStatusTone,
  ticketsSeed,
  type TicketStatus,
} from "@/lib/admin/tickets";

export default function TicketsPage() {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | TicketStatus>("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ticketsSeed.filter((ticket) => {
      const matchQuery =
        !q ||
        `${ticket.id} ${ticket.tenant} ${ticket.requester} ${ticket.subject} ${ticket.category}`
          .toLowerCase()
          .includes(q);
      const matchStatus = status === "all" || ticket.status === status;
      return matchQuery && matchStatus;
    });
  }, [query, status]);

  const counts = useMemo(() => {
    return {
      open: ticketsSeed.filter((t) => t.status === "open").length,
      progress: ticketsSeed.filter((t) => t.status === "in_progress").length,
      resolved: ticketsSeed.filter((t) => t.status === "resolved" || t.status === "closed").length,
    };
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
          Layanan & Keluhan
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Tiket dukungan</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">
          Kelola laporan pengguna secara terpisah antara daftar tiket dan detail percakapan.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center gap-4 pt-5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <CircleAlert className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Open</p>
              <p className="mt-0.5 text-2xl font-bold text-slate-900">{counts.open}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 pt-5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <Clock3 className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Diproses</p>
              <p className="mt-0.5 text-2xl font-bold text-slate-900">{counts.progress}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 pt-5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Ticket className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Selesai</p>
              <p className="mt-0.5 text-2xl font-bold text-slate-900">{counts.resolved}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Daftar tiket</CardTitle>
              <p className="mt-1 text-sm text-slate-500">Pilih tiket untuk membuka halaman detail.</p>
            </div>
            <Badge tone="info">{filtered.length} tiket</Badge>
          </div>
          <div className="grid gap-2 sm:grid-cols-[1fr_220px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari ID, tenant, subjek..."
                className="pl-9"
                aria-label="Cari tiket"
              />
            </div>
            <select
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              value={status}
              onChange={(e) => setStatus(e.target.value as "all" | TicketStatus)}
              aria-label="Filter status"
            >
              <option value="all">Semua status</option>
              <option value="open">Open</option>
              <option value="in_progress">Diproses</option>
              <option value="resolved">Selesai</option>
              <option value="closed">Ditutup</option>
            </select>
          </div>
        </CardHeader>
        <CardContent>
          {filtered.length === 0 ? (
            <EmptyState
              icon={<MessageSquareWarning className="h-6 w-6" />}
              title="Tiket tidak ditemukan"
              description="Coba ubah kata kunci atau filter status."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                    <th className="py-2 pr-3">Tiket</th>
                    <th className="py-2 pr-3">Tenant</th>
                    <th className="py-2 pr-3">Kategori</th>
                    <th className="py-2 pr-3">Prioritas</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3">Update terakhir</th>
                    <th className="py-2 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((ticket) => (
                    <tr key={ticket.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-slate-900">{ticket.id}</p>
                        <p className="mt-0.5 max-w-[320px] truncate text-xs text-slate-500">{ticket.subject}</p>
                      </td>
                      <td className="py-3 pr-3">
                        <p className="font-medium text-slate-800">{ticket.tenant}</p>
                        <p className="text-xs text-slate-500">{ticket.requester}</p>
                      </td>
                      <td className="py-3 pr-3 text-slate-600">{ticket.category}</td>
                      <td className="py-3 pr-3">
                        <Badge tone={ticketPriorityTone[ticket.priority]}>{ticketPriorityLabel[ticket.priority]}</Badge>
                      </td>
                      <td className="py-3 pr-3">
                        <Badge tone={ticketStatusTone[ticket.status]}>{ticketStatusLabel[ticket.status]}</Badge>
                      </td>
                      <td className="py-3 pr-3 text-slate-500">{formatDateTime(ticket.updatedAt)}</td>
                      <td className="py-3 text-right">
                        <Link
                          href={`/tickets/${ticket.id}` as Route}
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
