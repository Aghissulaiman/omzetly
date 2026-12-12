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

type TicketStatus = "open" | "in_progress" | "waiting_customer" | "resolved" | "closed";
type TicketPriority = "low" | "medium" | "high" | "urgent";
type MessageKind = "reply" | "internal_note";

type TicketMessage = {
  id: string;
  author: string;
  role: "admin" | "customer" | "system";
  kind: MessageKind;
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
  assignee: string | null;
  createdAt: string;
  updatedAt: string;
  messages: TicketMessage[];
};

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
  assigned_name: string | null;
};

type ApiTicketMessage = {
  id: string;
  author_type: string;
  body: string;
  created_at: string;
  author_name: string | null;
};

const ADMIN_OPTIONS = ["Belum ditugaskan", "Admin Utama", "Admin Support", "Admin Finance"];

const SEED: TicketItem[] = [
  {
    id: "t-1042",
    number: "TCK-1042",
    subject: "Pembayaran paket Pro gagal diverifikasi",
    tenantName: "Kopi Senja",
    requesterName: "Rani Putri",
    requesterEmail: "rani@kopisenja.id",
    status: "open",
    priority: "high",
    assignee: null,
    createdAt: "2026-05-18T09:10:00+07:00",
    updatedAt: "2026-05-18T09:10:00+07:00",
    messages: [
      { id: "m1", author: "Rani Putri", role: "customer", kind: "reply", body: "Saya sudah transfer untuk paket Pro tapi status masih pending.", createdAt: "2026-05-18T09:10:00+07:00" },
    ],
  },
  {
    id: "t-1041",
    number: "TCK-1041",
    subject: "Tidak bisa undang anggota tim",
    tenantName: "Laundry Cepat",
    requesterName: "Dimas Arya",
    requesterEmail: "dimas@laundrycepat.id",
    status: "in_progress",
    priority: "medium",
    assignee: "Admin Support",
    createdAt: "2026-05-18T08:40:00+07:00",
    updatedAt: "2026-05-18T10:05:00+07:00",
    messages: [
      { id: "m2", author: "Dimas Arya", role: "customer", kind: "reply", body: "Tombol undang anggota tidak merespons.", createdAt: "2026-05-18T08:40:00+07:00" },
      { id: "m3", author: "Admin Support", role: "admin", kind: "internal_note", body: "Cek log permission tenant_members.write.", createdAt: "2026-05-18T09:15:00+07:00" },
      { id: "m4", author: "Admin Support", role: "admin", kind: "reply", body: "Halo Kak Dimas, kami sedang mengecek kendala ini ya.", createdAt: "2026-05-18T10:05:00+07:00" },
    ],
  },
  {
    id: "t-1039",
    number: "TCK-1039",
    subject: "Laporan harian tidak muncul",
    tenantName: "Toko Berkah",
    requesterName: "Ahmad Fauzi",
    requesterEmail: "ahmad@tokoberkah.id",
    status: "waiting_customer",
    priority: "urgent",
    assignee: "Admin Utama",
    createdAt: "2026-05-17T14:20:00+07:00",
    updatedAt: "2026-05-17T16:30:00+07:00",
    messages: [
      { id: "m5", author: "Ahmad Fauzi", role: "customer", kind: "reply", body: "Laporan kemarin kosong padahal ada transaksi.", createdAt: "2026-05-17T14:20:00+07:00" },
      { id: "m6", author: "Admin Utama", role: "admin", kind: "reply", body: "Bisa kirim contoh nomor transaksi yang tidak muncul?", createdAt: "2026-05-17T16:30:00+07:00" },
    ],
  },
  {
    id: "t-1035",
    number: "TCK-1035",
    subject: "Permintaan ubah email owner",
    tenantName: "Snack Corner",
    requesterName: "Nadia Lestari",
    requesterEmail: "nadia@snackcorner.id",
    status: "resolved",
    priority: "low",
    assignee: "Admin Support",
    createdAt: "2026-05-16T11:00:00+07:00",
    updatedAt: "2026-05-16T13:00:00+07:00",
    messages: [
      { id: "m7", author: "Nadia Lestari", role: "customer", kind: "reply", body: "Mohon bantu ubah email owner akun kami.", createdAt: "2026-05-16T11:00:00+07:00" },
      { id: "m8", author: "Admin Support", role: "admin", kind: "reply", body: "Email owner sudah diperbarui. Silakan login dengan email baru.", createdAt: "2026-05-16T13:00:00+07:00" },
    ],
  },
];

function statusLabel(s: TicketStatus) {
  const map: Record<TicketStatus, string> = {
    open: "Open",
    in_progress: "Diproses",
    waiting_customer: "Menunggu customer",
    resolved: "Selesai",
    closed: "Ditutup",
  };
  return map[s];
}
function statusTone(s: TicketStatus) {
  if (s === "open") return "warning" as const;
  if (s === "in_progress") return "info" as const;
  if (s === "waiting_customer") return "neutral" as const;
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
  if (status === "in_progress" || status === "waiting_customer" || status === "resolved" || status === "closed") return status;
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
    kind: "reply",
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
    assignee: row.assigned_name ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    messages: [],
  };
}

async function tryFetchTickets(): Promise<TicketItem[] | null> {
  try {
    const res = await fetch("/api/backend/platform/tickets?limit=100", { cache: "no-store", credentials: "include" });
    if (!res.ok) return null;
    const payload = (await res.json()) as { data?: ApiTicketRow[] };
    return Array.isArray(payload.data) ? payload.data.map(mapTicket) : null;
  } catch {
    return null;
  }
}

async function fetchTicketMessages(id: string): Promise<TicketMessage[] | null> {
  try {
    const res = await fetch(`/api/backend/platform/tickets/${encodeURIComponent(id)}`, { cache: "no-store", credentials: "include" });
    if (!res.ok) return null;
    const payload = (await res.json()) as { data?: { messages?: ApiTicketMessage[] } };
    return Array.isArray(payload.data?.messages) ? payload.data.messages.map(mapMessage) : null;
  } catch {
    return null;
  }
}

async function resolveAssigneeId(name: string | null): Promise<string | null> {
  if (!name || name === "Belum ditugaskan") return null;
  try {
    const res = await fetch(`/api/backend/platform/accounts/users?search=${encodeURIComponent(name)}&limit=10`, {
      cache: "no-store",
      credentials: "include",
    });
    if (!res.ok) return null;
    const payload = (await res.json()) as { data?: Array<{ id: string; display_name: string | null }> };
    const match = (payload.data ?? []).find((u) => (u.display_name ?? "").toLowerCase() === name.toLowerCase());
    return match?.id ?? null;
  } catch {
    return null;
  }
}

export default function TicketsPage() {
  const [tickets, setTickets] = useState<TicketItem[]>(SEED);
  const [source, setSource] = useState<"demo" | "api">("demo");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | TicketStatus>("all");
  const [priority, setPriority] = useState<"all" | TicketPriority>("all");
  const [selectedId, setSelectedId] = useState<string>(SEED[0].id);
  const [reply, setReply] = useState("");
  const [replyKind, setReplyKind] = useState<MessageKind>("reply");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      const data = await tryFetchTickets();
      if (!active || !data) return;
      setTickets(data);
      if (data.length) setSelectedId(data[0].id);
      setSource("api");
    })();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (source !== "api" || !selectedId) return;
    let active = true;
    void (async () => {
      const messages = await fetchTicketMessages(selectedId);
      if (!active || !messages) return;
      setTickets((prev) => prev.map((t) => (t.id === selectedId ? { ...t, messages } : t)));
    })();
    return () => { active = false; };
  }, [selectedId, source]);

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
    setTickets((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch, updatedAt: new Date().toISOString() } : t)));
  }

  async function assignTicket(assignee: string) {
    if (!selected) return;
    const value = assignee === "Belum ditugaskan" ? null : assignee;
    setNotice(null);
    const adminId = await resolveAssigneeId(value);
    if (value && !adminId) {
      setNotice(`Admin "${value}" tidak ditemukan di daftar akun platform.`);
      return;
    }
    patchTicket(selected.id, { assignee: value });
    try {
      const res = await fetch(`/api/backend/platform/tickets/${encodeURIComponent(selected.id)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignedAdminId: adminId }),
      });
      if (res.status === 401) { redirectToLogin(); return; }
      const payload = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!res.ok) throw new Error(payload?.error?.message ?? `Gagal menugaskan (${res.status})`);
      setNotice(`Tiket ${selected.number} ditugaskan ke ${value ?? "belum ditugaskan"}.`);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Gagal menugaskan tiket.");
    }
  }

  async function changeStatus(next: TicketStatus) {
    if (!selected) return;
    patchTicket(selected.id, { status: next });
    const backendStatus = next === "waiting_customer" ? "in_progress" : next;
    try {
      const res = await fetch(`/api/backend/platform/tickets/${encodeURIComponent(selected.id)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: backendStatus }),
      });
      if (res.status === 401) { redirectToLogin(); return; }
      const payload = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!res.ok) throw new Error(payload?.error?.message ?? `Gagal mengubah status (${res.status})`);
      setNotice(
        next === "waiting_customer"
          ? "Backend belum punya status menunggu customer; tiket disimpan sebagai Diproses."
          : `Status tiket diubah ke ${statusLabel(next)}.`,
      );
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Gagal mengubah status tiket.");
    }
  }

  async function sendReply() {
    if (!selected || !reply.trim()) return;
    setBusy(true);
    const body = reply.trim();
    const msg: TicketMessage = {
      id: `local-${Date.now()}`,
      author: "Admin",
      role: "admin",
      kind: replyKind,
      body,
      createdAt: new Date().toISOString(),
    };
    setTickets((prev) => prev.map((t) => t.id === selected.id ? { ...t, messages: [...t.messages, msg], updatedAt: msg.createdAt } : t));
    setReply("");

    if (replyKind === "internal_note") {
      setNotice("Catatan internal belum didukung endpoint backend; hanya tersimpan di sesi ini.");
      setBusy(false);
      return;
    }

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
      setNotice("Balasan terkirim.");
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Gagal mengirim balasan.");
    } finally {
      setBusy(false);
    }
  }

  const counts = {
    total: tickets.length,
    open: tickets.filter((t) => t.status === "open").length,
    progress: tickets.filter((t) => t.status === "in_progress" || t.status === "waiting_customer").length,
    urgent: tickets.filter((t) => t.priority === "urgent" && t.status !== "resolved" && t.status !== "closed").length,
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Layanan & keluhan"
        title="Tiket support"
        description="Filter tiket, tugaskan admin, dan kelola balasan atau catatan internal."
      />

      {source === "demo" ? (
        <Banner tone="warning">
          Data contoh karena backend belum bisa dihubungi. Aksi tulis tetap dicoba ke backend.
        </Banner>
      ) : null}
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
                <option value="waiting_customer">Menunggu customer</option>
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
                      <Select value={selected.assignee ?? "Belum ditugaskan"} onChange={(e) => void assignTicket(e.target.value)} aria-label="Assign admin">
                        {ADMIN_OPTIONS.map((name) => <option key={name} value={name}>{name}</option>)}
                      </Select>
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-xs font-medium text-slate-600">Status</span>
                      <Select value={selected.status} onChange={(e) => void changeStatus(e.target.value as TicketStatus)} aria-label="Ubah status tiket">
                        <option value="open">Open</option>
                        <option value="in_progress">Diproses</option>
                        <option value="waiting_customer">Menunggu customer</option>
                        <option value="resolved">Selesai</option>
                        <option value="closed">Ditutup</option>
                      </Select>
                    </label>
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-sm font-semibold text-slate-900">Thread balasan & catatan internal</p>
                  <div className="max-h-[360px] space-y-3 overflow-auto rounded-xl border border-slate-200 bg-white p-3">
                    {selected.messages.map((m) => {
                      const internal = m.kind === "internal_note";
                      return (
                        <div key={m.id} className={`rounded-xl px-3 py-2 ${internal ? "border border-amber-200 bg-amber-50" : m.role === "admin" ? "border border-brand-100 bg-brand-50/50" : "border border-slate-200 bg-slate-50"}`}>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-800"><UserRound className="h-3.5 w-3.5" />{m.author}</span>
                            <Badge tone={internal ? "warning" : m.role === "admin" ? "info" : "neutral"}>{internal ? "Catatan internal" : m.role === "admin" ? "Balasan admin" : "Customer"}</Badge>
                            <span className="text-[11px] text-slate-400">{formatDateTime(m.createdAt)}</span>
                          </div>
                          <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{m.body}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-3 rounded-xl border border-slate-200 p-3">
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => setReplyKind("reply")} className={`rounded-lg px-3 py-1.5 text-xs font-medium ${replyKind === "reply" ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-700"}`}>Balasan ke customer</button>
                    <button type="button" onClick={() => setReplyKind("internal_note")} className={`rounded-lg px-3 py-1.5 text-xs font-medium ${replyKind === "internal_note" ? "bg-amber-500 text-white" : "bg-slate-100 text-slate-700"}`}>Catatan internal</button>
                  </div>
                  <textarea className="min-h-[96px] w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-400" placeholder={replyKind === "internal_note" ? "Tulis catatan internal (tidak terlihat customer)..." : "Tulis balasan untuk customer..."} value={reply} onChange={(e) => setReply(e.target.value)} />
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
