"use client";

import Link from "next/link";
import type { Route } from "next";
import { Suspense, useMemo, useState } from "react";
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
import { formatDateTime } from "@/lib/format";
import {
  getTicketById,
  ticketPriorityLabel,
  ticketPriorityTone,
  ticketStatusLabel,
  ticketStatusTone,
  type TicketStatus,
} from "@/lib/admin/tickets";

function TicketDetailContent() {
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === "string" ? params.id : "";
  const initial = useMemo(() => getTicketById(id), [id]);

  const [status, setStatus] = useState<TicketStatus>(initial?.status ?? "open");
  const [messages, setMessages] = useState(initial?.messages ?? []);
  const [reply, setReply] = useState("");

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
              description="Tiket yang Anda cari tidak tersedia."
            />
          </CardContent>
        </Card>
      </div>
    );
  }

  function sendReply() {
    const text = reply.trim();
    if (!text) return;
    setMessages((prev) => [
      ...prev,
      { from: "admin", author: "Admin Platform", text, at: new Date().toISOString() },
    ]);
    if (status === "open") setStatus("in_progress");
    setReply("");
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link href={"/tickets" as Route} className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900">
            <ArrowLeft className="h-4 w-4" /> Kembali ke daftar tiket
          </Link>
          <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
            Detail tiket
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">{initial.subject}</h1>
          <p className="mt-2 text-sm text-slate-600">{initial.id} · {initial.category}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={ticketPriorityTone[initial.priority]}>Prioritas {ticketPriorityLabel[initial.priority]}</Badge>
          <Badge tone={ticketStatusTone[status]}>{ticketStatusLabel[status]}</Badge>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[0.72fr_1.28fr]">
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
                <div>
                  <p className="text-xs text-slate-500">Email</p>
                  <p className="font-medium text-slate-900">{initial.email}</p>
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
                    onClick={() => setStatus(value)}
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
            <div className="space-y-3">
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
                    <p className="mt-2 text-sm leading-relaxed">{message.text}</p>
                  </div>
                );
              })}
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
                <Button type="button" onClick={sendReply} disabled={!reply.trim()}>
                  <Send className="h-4 w-4" /> Kirim balasan
                </Button>
                <Button type="button" variant="secondary" onClick={() => setStatus("resolved")}>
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
