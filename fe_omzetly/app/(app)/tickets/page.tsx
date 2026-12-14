"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Clock3,
  MessageSquareText,
  Search,
  Send,
  Ticket,
  UserRound,
} from "lucide-react";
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
import { redirectToLogin } from "@/lib/api/proxy";

type TicketStatus = "open" | "in_progress" | "resolved" | "closed";
type TicketPriority = "low" | "medium" | "high" | "urgent";

type TicketMessage = {
  id: string;
  author: string;
  role: "admin" | "customer" | "system";
  body: string;
  createdAt: string;
};

type TicketItem = {
  id: string;
  number: string;
  subject: string;
  tenantName: string;
  requesterName: string;
  requesterEmail: string;
  status: TicketStatus;
  priority: TicketPriority;
  assigneeId: string | null;
  assignee: string | null;
  createdAt: string;
  updatedAt: string;
  messages: TicketMessage[];
};

type AdminOption = { id: string; name: string; email: string };

type ApiTicketRow = {
  id: string;
  subject: string;
  status: string;
  priority: string;
  created_at: string;
  updated_at: string;
  tenant_name: string | null;
  user_name: string | null;
  user_email: string | null;
  assigned_admin_id: string | null;
  assigned_name: string | null;
};

type ApiTicketMessage = {
  id: string;
  author_type: string;
  body: string;
  created_at: string;
  author_name: string | null;
};

type ApiPlatformAdmin = {
  user_id: string;
  email: string;
  display_name: string | null;
};

function statusLabel(s: TicketStatus) {
  const map: Record<TicketStatus, string> = {
    open: "Open",
    in_progress: "Diproses",
    resolved: "Selesai",
    closed: "Ditutup",
  };
  return map[s];
}
function statusTone(s: TicketStatus) {
  if (s === "open") return "warning" as const;
  if (s === "in_progress") return "info" as const;
  if (s === "resolved") return "success" as const;
  return "neutral" as const;
}
function priorityLabel(p: TicketPriority) {
  const map: Record<TicketPriority, string> = { low: "Rendah", medium: "Sedang", high: "Tinggi", urgent: "Mendesak" };
  return map[p];
}
function priorityTone(p: TicketPriority) {
  if (p === "urgent") return "danger" as const;
  if (p === "high") return "warning" as const;
  if (p === "medium") return "info" as const;
  return "neutral" as const;
}

function mapStatus(status: string): TicketStatus {
  if (status === "in_progress" || status === "resolved" || status === "closed") return status;
  return "open";
}

function mapPriority(priority: string): TicketPriority {
  if (priority === "urgent" || priority === "high" || priority === "low") return priority;
  return "medium";
}

function mapMessage(row: ApiTicketMessage): TicketMessage {
  const role = row.author_type === "admin" ? "admin" : row.author_type === "system" ? "system" : "customer";
  return {
    id: row.id,
    author: row.author_name || (role === "admin" ? "Admin" : role === "system" ? "Sistem" : "Customer"),
    role,
    body: row.body,
    createdAt: row.created_at,
  };
}

function mapTicket(row: ApiTicketRow): TicketItem {
  return {
    id: row.id,
    number: `TCK-${row.id.slice(0, 6).toUpperCase()}`,
    subject: row.subject,
    tenantName: row.tenant_name ?? "—",
    requesterName: row.user_name ?? "—",
    requesterEmail: row.user_email ?? "—",
    status: mapStatus(row.status),
    priority: mapPriority(row.priority),
    assigneeId: row.assigned_admin_id,
    assignee: row.assigned_name ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    messages: [],
  };
}

async function fetchTickets(): Promise<TicketItem[]> {
  const res = await fetch("/api/backend/platform/tickets?limit=100", { cache: "no-store", credentials: "include" });
  if (res.status === 401) { redirectToLogin(); throw new Error("Sesi berakhir."); }
  const payload = (await res.json().catch(() => null)) as { data?: ApiTicketRow[]; error?: { message?: string } } | null;
  if (!res.ok) throw new Error(payload?.error?.message ?? `Gagal memuat tiket (${res.status})`);
  return Array.isArray(payload?.data) ? payload.data.map(mapTicket) : [];
}

async function fetchAdmins(): Promise<AdminOption[]> {
  const res = await fetch("/api/backend/platform/roles", { cache: "no-store", credentials: "include" });
  if (res.status === 401) { redirectToLogin(); throw new Error("Sesi berakhir."); }
  const payload = (await res.json().catch(() => null)) as { data?: { admins?: ApiPlatformAdmin[] }; error?: { message?: string } } | null;
  if (!res.ok) throw new Error(payload?.error?.message ?? `Gagal memuat admin (${res.status})`);
  return (payload?.data?.admins ?? []).map((row) => ({
    id: row.user_id,
    name: row.display_name || row.email,
    email: row.email,
  }));
}

async function fetchTicketMessages(id: string): Promise<TicketMessage[]> {
  const res = await fetch(`/api/backend/platform/tickets/${encodeURIComponent(id)}`, { cache: "no-store", credentials: "include" });
  if (res.status === 401) { redirectToLogin(); throw new Error("Sesi berakhir."); }
  const payload = (await res.json().catch(() => null)) as { data?: { messages?: ApiTicketMessage[] }; error?: { message?: string } } | null;
  if (!res.ok) throw new Error(payload?.error?.message ?? `Gagal memuat percakapan (${res.status})`);
  return Array.isArray(payload?.data?.messages) ? payload.data.messages.map(mapMessage) : [];
}

export default function TicketsPage() {
  const [tickets, setTickets] = useState<TicketItem[]>([]);
  const [adminOptions, setAdminOptions] = useState<AdminOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | TicketStatus>("all");
  const [priority, setPriority] = useState<"all" | TicketPriority>("all");
  const [selectedId, setSelectedId] = useState<string>("");
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [ticketList, admins] = await Promise.all([fetchTickets(), fetchAdmins()]);
      setTickets(ticketList);
      setAdminOptions(admins);
      setSelectedId((current) => current || ticketList[0]?.id || "");
    } catch (e) {
      setTickets([]);
      setAdminOptions([]);
      setSelectedId("");
      setError(e instanceof Error ? e.message : "Gagal memuat tiket.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Muat data awal dari backend.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    void (async () => {
      try {
        const messages = await fetchTicketMessages(selectedId);
        if (!active) return;
        setTickets((prev) => prev.map((t) => (t.id === selectedId ? { ...t, messages } : t)));
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Gagal memuat percakapan tiket.");
      }
    })();
    return () => { active = false; };
  }, [selectedId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tickets.filter((t) => {
      const matchQuery = !q || `${t.number} ${t.subject} ${t.tenantName} ${t.requesterName} ${t.requesterEmail}`.toLowerCase().includes(q);
      const matchStatus = status === "all" || t.status === status;
      const matchPriority = priority === "all" || t.priority === priority;
      return matchQuery && matchStatus && matchPriority;
    });
  }, [tickets, query, status, priority]);

  const selected = tickets.find((t) => t.id === selectedId) ?? filtered[0] ?? null;

  function patchTicket(id: string, patch: Partial<TicketItem>) {
    setTickets((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  }

  async function assignTicket(assigneeId: string) {
    if (!selected) return;
    const value = assigneeId === "unassigned" ? null : assigneeId;
    const admin = value ? adminOptions.find((option) => option.id === value) : null;
    setNotice(null);
    setError(null);
    try {
      const res = await fetch(`/api/backend/platform/tickets/${encodeURIComponent(selected.id)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignedAdminId: value }),
      });
      if (res.status === 401) { redirectToLogin(); return; }
      const payload = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!res.ok) throw new Error(payload?.error?.message ?? `Gagal menugaskan (${res.status})`);
      patchTicket(selected.id, { assigneeId: value, assignee: admin?.name ?? null });
      setNotice(`Tiket ${selected.number} ditugaskan ke ${admin?.name ?? "belum ditugaskan"}.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menugaskan tiket.");
    }
  }

  async function changeStatus(next: TicketStatus) {
    if (!selected) return;
    setNotice(null);
    setError(null);
    try {
      const res = await fetch(`/api/backend/platform/tickets/${encodeURIComponent(selected.id)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      if (res.status === 401) { redirectToLogin(); return; }
      const payload = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!res.ok) throw new Error(payload?.error?.message ?? `Gagal mengubah status (${res.status})`);
      patchTicket(selected.id, { status: next });
      setNotice(`Status tiket diubah ke ${statusLabel(next)}.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal mengubah status tiket.");
    }
  }

  async function sendReply() {
    if (!selected || !reply.trim()) return;
    setBusy(true);
    setNotice(null);
    setError(null);
    const body = reply.trim();
    try {
      const res = await fetch(`/api/backend/platform/tickets/${encodeURIComponent(selected.id)}/replies`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      if (res.status === 401) { redirectToLogin(); return; }
      const payload = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!res.ok) throw new Error(payload?.error?.message ?? `Gagal mengirim balasan (${res.status})`);
      setReply("");
      const messages = await fetchTicketMessages(selected.id);
      patchTicket(selected.id, { messages, updatedAt: new Date().toISOString() });
      setNotice("Balasan terkirim.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal mengirim balasan.");
    } finally {
      setBusy(false);
    }
  }

  const counts = {
    total: tickets.length,
    open: tickets.filter((t) => t.status === "open").length,
    progress: tickets.filter((t) => t.status === "in_progress").length,
    urgent: tickets.filter((t) => t.priority === "urgent" && t.status !== "resolved" && t.status !== "closed").length,
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Layanan & keluhan"
        title="Tiket support"
        description="Filter tiket, tugaskan admin, dan kelola balasan ke customer."
      />

      {loading ? <Banner tone="info">Memuat tiket…</Banner> : null}
      {error ? <Banner tone="danger">{error}</Banner> : null}
      {notice ? <Banner tone="success">{notice}</Banner> : null}

      <KpiGrid>
        <KpiCard label="Total tiket" value={counts.total} icon={<Ticket className="h-5 w-5" />} />
        <KpiCard label="Open" value={counts.open} icon={<Clock3 className="h-5 w-5" />} tone="amber" />
        <KpiCard label="Dalam proses" value={counts.progress} icon={<MessageSquareText className="h-5 w-5" />} tone="sky" />
        <KpiCard label="Mendesak" value={counts.urgent} icon={<Ticket className="h-5 w-5" />} tone="rose" />
      </KpiGrid>

      <div className="grid gap-5 xl:grid-cols-[0.95fr_1.05fr]">
        <Card className="min-w-0">
          <CardHeader className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <CardTitle>Daftar tiket</CardTitle>
              <Badge tone="neutral">{filtered.length} tiket</Badge>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="relative sm:col-span-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input className="pl-9" placeholder="Cari tiket..." value={query} onChange={(e) => setQuery(e.target.value)} />
              </div>
              <Select value={status} onChange={(e) => setStatus(e.target.value as "all" | TicketStatus)} aria-label="Filter status">
                <option value="all">Semua status</option>
                <option value="open">Open</option>
                <option value="in_progress">Diproses</option>
                <option value="resolved">Selesai</option>
                <option value="closed">Ditutup</option>
              </Select>
              <Select value={priority} onChange={(e) => setPriority(e.target.value as "all" | TicketPriority)} aria-label="Filter prioritas">
                <option value="all">Semua prioritas</option>
                <option value="urgent">Mendesak</option>
                <option value="high">Tinggi</option>
                <option value="medium">Sedang</option>
                <option value="low">Rendah</option>
              </Select>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            {filtered.length === 0 ? (
              <EmptyState icon={<Ticket className="h-6 w-6" />} title="Tidak ada tiket" description="Coba ubah filter pencarian." />
            ) : (
              filtered.map((t) => (
                <button key={t.id} type="button" onClick={() => setSelectedId(t.id)} className={`w-full rounded-xl border p-3 text-left transition ${selected?.id === t.id ? "border-brand-300 bg-brand-50/40" : "border-slate-200 bg-white hover:border-slate-300"}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{t.number} · {t.subject}</p>
                      <p className="mt-0.5 truncate text-xs text-slate-500">{t.tenantName} · {t.requesterName}</p>
                    </div>
                    <Badge tone={statusTone(t.status)}>{statusLabel(t.status)}</Badge>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <Badge tone={priorityTone(t.priority)}>{priorityLabel(t.priority)}</Badge>
                    <span className="text-[11px] text-slate-400">{formatDateTime(t.updatedAt)}</span>
                    <span className="text-[11px] text-slate-500">Assignee: {t.assignee ?? "Belum ditugaskan"}</span>
                  </div>
                </button>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Detail tiket</CardTitle>
          </CardHeader>
          <CardContent>
            {!selected ? (
              <EmptyState icon={<MessageSquareText className="h-6 w-6" />} title="Pilih tiket" description="Pilih tiket di sebelah kiri untuk melihat detail." />
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-base font-semibold text-slate-900">{selected.subject}</p>
                      <p className="mt-1 text-sm text-slate-600">{selected.number} · {selected.tenantName}</p>
                      <p className="mt-1 text-xs text-slate-500">{selected.requesterName} ({selected.requesterEmail})</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge tone={statusTone(selected.status)}>{statusLabel(selected.status)}</Badge>
                      <Badge tone={priorityTone(selected.priority)}>{priorityLabel(selected.priority)}</Badge>
                    </div>
                  </div>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="mb-1 block text-xs font-medium text-slate-600">Assign admin</span>
                      <Select value={selected.assigneeId ?? "unassigned"} onChange={(e) => void assignTicket(e.target.value)} aria-label="Assign admin">
                        <option value="unassigned">Belum ditugaskan</option>
                        {selected.assigneeId && !adminOptions.some((option) => option.id === selected.assigneeId) ? (
                          <option value={selected.assigneeId}>{selected.assignee ?? "Admin"}</option>
                        ) : null}
                        {adminOptions.map((admin) => (
                          <option key={admin.id} value={admin.id}>{admin.name}</option>
                        ))}
                      </Select>
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-xs font-medium text-slate-600">Status</span>
                      <Select value={selected.status} onChange={(e) => void changeStatus(e.target.value as TicketStatus)} aria-label="Ubah status tiket">
                        <option value="open">Open</option>
                        <option value="in_progress">Diproses</option>
                        <option value="resolved">Selesai</option>
                        <option value="closed">Ditutup</option>
                      </Select>
                    </label>
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-sm font-semibold text-slate-900">Thread balasan</p>
                  <div className="max-h-[360px] space-y-3 overflow-auto rounded-xl border border-slate-200 bg-white p-3">
                    {selected.messages.length === 0 ? (
                      <p className="py-6 text-center text-sm text-slate-500">Belum ada balasan pada tiket ini.</p>
                    ) : (
                      selected.messages.map((m) => (
                        <div key={m.id} className={`rounded-xl px-3 py-2 ${m.role === "admin" ? "border border-brand-100 bg-brand-50/50" : "border border-slate-200 bg-slate-50"}`}>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-800"><UserRound className="h-3.5 w-3.5" />{m.author}</span>
                            <Badge tone={m.role === "admin" ? "info" : "neutral"}>{m.role === "admin" ? "Balasan admin" : m.role === "system" ? "Sistem" : "Customer"}</Badge>
                            <span className="text-[11px] text-slate-400">{formatDateTime(m.createdAt)}</span>
                          </div>
                          <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{m.body}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="space-y-3 rounded-xl border border-slate-200 p-3">
                  <textarea className="min-h-[96px] w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-400" placeholder="Tulis balasan untuk customer..." value={reply} onChange={(e) => setReply(e.target.value)} />
                  <div className="flex justify-end">
                    <Button type="button" onClick={() => void sendReply()} disabled={busy || !reply.trim()}>
                      <Send className="h-4 w-4" /> Kirim
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
