"use client";

import Link from "next/link";
import type { Route } from "next";
import { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  Clock3,
  Mail,
  Paperclip,
  Send,
  Tag,
  User,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
} from "@/components/ui";
import { Banner, PageHeader } from "@/components/layout/page-primitives";
import { formatDateTime } from "@/lib/format";
import { redirectToLogin } from "@/lib/api/proxy";
import {
  ticketPriorityLabel,
  ticketPriorityTone,
  ticketStatusLabel,
  ticketStatusTone,
  type Ticket,
  type TicketMessage,
  type TicketStatus,
} from "@/lib/admin/tickets";

type ApiTicketMessage = {
  id: string;
  author_type: string;
  author_name: string | null;
  body: string;
  created_at: string;
};

type ApiTicketDetail = {
  id: string;
  subject: string;
  category: string | null;
  status: string;
  priority: string;
  created_at: string;
  updated_at: string;
  tenant_name: string | null;
  user_name: string | null;
  user_email: string | null;
  messages?: ApiTicketMessage[];
  attachments?: Array<{ filename: string }>;
};

function toStatus(value: string): TicketStatus {
  if (value === "in_progress" || value === "resolved" || value === "closed") return value;
  return "open";
}

function toPriority(value: string): Ticket["priority"] {
  if (value === "urgent" || value === "high" || value === "low") return value;
  return "medium";
}

function toTicket(data: ApiTicketDetail): Ticket {
  const messages: TicketMessage[] = (data.messages ?? []).map((m) => ({
    from: m.author_type === "admin" ? "admin" : "user",
    author: m.author_name || (m.author_type === "admin" ? "Admin Platform" : "Customer"),
    text: m.body,
    at: m.created_at,
  }));
  return {
    id: `TCK-${data.id.slice(0, 6).toUpperCase()}`,
    tenant: data.tenant_name ?? "—",
    requester: data.user_name ?? "—",
    email: data.user_email ?? "—",
    category: data.category ?? "Umum",
    subject: data.subject,
    status: toStatus(data.status),
    priority: toPriority(data.priority),
    createdAt: data.created_at,
    updatedAt: data.updated_at,
    attachment: data.attachments?.[0]?.filename,
    messages,
  };
}

function TicketDetailContent() {
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === "string" ? params.id : "";
  const [initial, setInitial] = useState<Ticket | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<TicketStatus>("open");
  const [messages, setMessages] = useState<TicketMessage[]>([]);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset state saat tiket berubah
    setLoading(true);
    setError(null);
    void (async () => {
      try {
        const res = await fetch(`/api/backend/platform/tickets/${encodeURIComponent(id)}`, {
          cache: "no-store",
          credentials: "include",
        });
        if (res.status === 401) {
          redirectToLogin();
          return;
        }
        const payload = (await res.json().catch(() => null)) as
          | { data?: ApiTicketDetail; error?: { message?: string } }
          | null;
        if (!res.ok || !payload?.data) {
          throw new Error(payload?.error?.message ?? `Gagal memuat tiket (${res.status})`);
        }
        if (!active) return;
        const ticket = toTicket(payload.data);
        setInitial(ticket);
        setStatus(ticket.status);
        setMessages(ticket.messages);
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Gagal memuat tiket.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [id]);

  async function changeStatus(next: TicketStatus) {
    setError(null);
    try {
      const res = await fetch(`/api/backend/platform/tickets/${encodeURIComponent(id)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      if (res.status === 401) { redirectToLogin(); return; }
      const payload = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!res.ok) throw new Error(payload?.error?.message ?? `Gagal mengubah status (${res.status})`);
      setStatus(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal mengubah status tiket.");
    }
  }

  async function sendReply() {
    const text = reply.trim();
    if (!text) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/backend/platform/tickets/${encodeURIComponent(id)}/replies`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: text }),
      });
      if (res.status === 401) { redirectToLogin(); return; }
      const payload = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!res.ok) throw new Error(payload?.error?.message ?? `Gagal mengirim balasan (${res.status})`);
      setMessages((prev) => [
        ...prev,
        { from: "admin", author: "Admin Platform", text, at: new Date().toISOString() },
      ]);
      if (status === "open" || status === "resolved") setStatus("in_progress");
      setReply("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal mengirim balasan.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <div className="p-2 text-sm text-slate-500">Memuat detail tiket...</div>;
  }

  if (!initial) {
    return (
      <div className="space-y-4">
        <Link href={"/tickets" as Route} className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900">
          <ArrowLeft className="h-4 w-4" /> Kembali ke daftar tiket
        </Link>
        <Card>
          <CardContent className="pt-5">
            <EmptyState
              icon={<Tag className="h-6 w-6" />}
              title="Tiket tidak ditemukan"
              description={error ?? "Tiket yang Anda cari tidak tersedia."}
            />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <Link href={"/tickets" as Route} className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900">
          <ArrowLeft className="h-4 w-4" /> Kembali ke daftar tiket
        </Link>
        <PageHeader
          eyebrow="Detail tiket"
          title={initial.subject}
          description={`${initial.id} · ${initial.category}`}
          actions={
            <>
              <Badge tone={ticketPriorityTone[initial.priority]}>Prioritas {ticketPriorityLabel[initial.priority]}</Badge>
              <Badge tone={ticketStatusTone[status]}>{ticketStatusLabel[status]}</Badge>
            </>
          }
        />
      </div>

      {error ? <Banner tone="danger">{error}</Banner> : null}

      <div className="grid gap-5 xl:grid-cols-[0.72fr_1.28fr]">
        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Informasi tiket</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3 text-sm">
              <div className="flex items-start gap-3">
                <Building2 className="mt-0.5 h-4 w-4 text-slate-400" />
                <div>
                  <p className="text-xs text-slate-500">Tenant</p>
                  <p className="font-medium text-slate-900">{initial.tenant}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <User className="mt-0.5 h-4 w-4 text-slate-400" />
                <div>
                  <p className="text-xs text-slate-500">Pemohon</p>
                  <p className="font-medium text-slate-900">{initial.requester}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="mt-0.5 h-4 w-4 text-slate-400" />
                <div className="min-w-0">
                  <p className="text-xs text-slate-500">Email</p>
                  <p className="break-all font-medium text-slate-900">{initial.email}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Clock3 className="mt-0.5 h-4 w-4 text-slate-400" />
                <div>
                  <p className="text-xs text-slate-500">Dibuat</p>
                  <p className="font-medium text-slate-900">{formatDateTime(initial.createdAt)}</p>
                </div>
              </div>
              {initial.attachment ? (
                <div className="flex items-start gap-3">
                  <Paperclip className="mt-0.5 h-4 w-4 text-slate-400" />
                  <div>
                    <p className="text-xs text-slate-500">Lampiran</p>
                    <p className="font-medium text-slate-900">{initial.attachment}</p>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="border-t border-slate-200 pt-4">
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">Ubah status</p>
              <div className="flex flex-wrap gap-2">
                {(["open", "in_progress", "resolved", "closed"] as TicketStatus[]).map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => void changeStatus(value)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                      status === value
                        ? "border-brand-300 bg-brand-50 text-brand-700"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {ticketStatusLabel[value]}
                  </button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Percakapan</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="max-h-[520px] space-y-3 overflow-auto pr-1">
              {messages.map((message, index) => {
                const isAdmin = message.from === "admin";
                return (
                  <div
                    key={`${initial.id}-${index}`}
                    className={`max-w-[92%] rounded-2xl px-4 py-3 ${
                      isAdmin ? "ml-auto bg-brand-600 text-white" : "bg-slate-100 text-slate-800"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className={`text-[11px] font-semibold ${isAdmin ? "text-brand-100" : "text-slate-500"}`}>
                        {message.author}
                      </p>
                      <p className={`text-[11px] ${isAdmin ? "text-brand-100" : "text-slate-400"}`}>
                        {formatDateTime(message.at)}
                      </p>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{message.text}</p>
                  </div>
                );
              })}
              {messages.length === 0 ? (
                <EmptyState title="Belum ada percakapan" description="Balasan pertama akan tampil di sini." />
              ) : null}
            </div>

            <div className="border-t border-slate-200 pt-4">
              <label htmlFor="ticket-reply" className="mb-2 block text-sm font-medium text-slate-700">
                Balasan admin
              </label>
              <textarea
                id="ticket-reply"
                className="min-h-[120px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-brand-500 placeholder:text-slate-400 focus:ring-2"
                placeholder="Tulis balasan yang jelas untuk pengguna..."
                value={reply}
                onChange={(e) => setReply(e.target.value)}
              />
              <div className="mt-3 flex flex-wrap gap-2">
                <Button type="button" onClick={() => void sendReply()} disabled={busy || !reply.trim()}>
                  <Send className="h-4 w-4" /> Kirim balasan
                </Button>
                <Button type="button" variant="secondary" onClick={() => void changeStatus("resolved")}>
                  Tandai selesai
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}


export default function TicketDetailPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Memuat detail tiket...</div>}>
      <TicketDetailContent />
    </Suspense>
  );
}
