"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  LifeBuoy,
  LoaderCircle,
  Mail,
  MessageSquarePlus,
  Send,
  ShieldCheck,
} from "lucide-react";
import { apiGet, apiSend } from "@/lib/api/browser";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
} from "@/components/ui";

type Ticket = {
  id: string;
  subject: string;
  category: string;
  status: string;
  priority: string;
  created_at: string;
  updated_at: string;
  message_count: number;
  last_message_at: string | null;
};

const CATEGORY_OPTIONS = [
  { value: "bug", label: "Bug / error" },
  { value: "payment", label: "Pembayaran / langganan" },
  { value: "account", label: "Akun / akses" },
  { value: "feature_request", label: "Saran fitur" },
  { value: "other", label: "Lainnya" },
] as const;

function statusLabel(status: string) {
  switch (status) {
    case "open":
      return "Dibuka";
    case "in_progress":
      return "Diproses";
    case "resolved":
      return "Selesai";
    case "closed":
      return "Ditutup";
    default:
      return status;
  }
}

function statusTone(status: string): "warning" | "info" | "success" | "neutral" {
  switch (status) {
    case "open":
      return "warning";
    case "in_progress":
      return "info";
    case "resolved":
      return "success";
    case "closed":
    default:
      return "neutral";
  }
}

function formatDate(value?: string | null) {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
}

export function HelpView() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [subject, setSubject] = useState("");
  const [category, setCategory] =
    useState<(typeof CATEGORY_OPTIONS)[number]["value"]>("bug");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const ticketsRes = await apiGet<Ticket[]>("/support/tickets?limit=20");
      setTickets(Array.isArray(ticketsRes.data) ? ticketsRes.data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data bantuan.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function submitTicket() {
    const s = subject.trim();
    const m = message.trim();
    if (s.length < 5) {
      setError("Subjek minimal 5 karakter.");
      return;
    }
    if (m.length < 5) {
      setError("Pesan laporan minimal 5 karakter.");
      return;
    }
    setSending(true);
    setError("");
    setNotice("");
    try {
      await apiSend("/support/tickets", "POST", {
        subject: s,
        category,
        priority: "normal",
        message: m,
      });
      setSubject("");
      setMessage("");
      setCategory("bug");
      setNotice("Laporan berhasil dikirim. Tim kami akan menindaklanjuti.");
      const ticketsRes = await apiGet<Ticket[]>("/support/tickets?limit=20");
      setTickets(Array.isArray(ticketsRes.data) ? ticketsRes.data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengirim laporan.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="relative bg-gradient-to-br from-brand-50 via-white to-slate-50 px-5 py-6 sm:px-7 sm:py-8">
          <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-brand-100/70 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-10 left-1/3 h-32 w-32 rounded-full bg-sky-100/60 blur-2xl" />
          <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-brand-100 bg-white/80 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-700 shadow-sm">
                <LifeBuoy className="h-3.5 w-3.5" />
                Pusat Bantuan
              </div>
              <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
                Butuh bantuan? Kami siap membantu.
              </h1>
              <p className="mt-2 text-sm leading-6 text-slate-600 sm:text-base">
                Laporkan kendala, kirim pertanyaan, atau sampaikan kebutuhan Anda.
                Tim Omzetly akan menindaklanjuti laporan yang masuk.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:w-[28rem]">
              <div className="rounded-2xl border border-white/80 bg-white/80 p-3 shadow-sm backdrop-blur">
                <div className="flex items-center gap-2 text-slate-500">
                  <Clock3 className="h-4 w-4 text-brand-600" />
                  <span className="text-[11px] font-medium uppercase tracking-wide">Respon</span>
                </div>
                <p className="mt-2 text-sm font-semibold text-slate-900">Secepatnya</p>
              </div>
              <div className="rounded-2xl border border-white/80 bg-white/80 p-3 shadow-sm backdrop-blur">
                <div className="flex items-center gap-2 text-slate-500">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  <span className="text-[11px] font-medium uppercase tracking-wide">Laporan</span>
                </div>
                <p className="mt-2 text-sm font-semibold text-slate-900">Tercatat aman</p>
              </div>
              <div className="rounded-2xl border border-white/80 bg-white/80 p-3 shadow-sm backdrop-blur">
                <div className="flex items-center gap-2 text-slate-500">
                  <Mail className="h-4 w-4 text-sky-600" />
                  <span className="text-[11px] font-medium uppercase tracking-wide">Status</span>
                </div>
                <p className="mt-2 text-sm font-semibold text-slate-900">Bisa dipantau</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {error ? (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <p>{error}</p>
        </div>
      ) : null}
      {notice ? (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
          <p>{notice}</p>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-slate-100 bg-slate-50/60">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
                <MessageSquarePlus className="h-5 w-5" />
              </div>
              <div>
                <CardTitle>Buat laporan baru</CardTitle>
                <CardDescription className="mt-1">
                  Jelaskan kendala yang Anda alami agar tim kami bisa membantu
                  dengan lebih cepat.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-5 pt-6">
            <div className="space-y-1.5">
              <Label htmlFor="help-subject">Subjek</Label>
              <Input
                id="help-subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Contoh: Tidak bisa menyimpan transaksi"
                maxLength={120}
              />
              <p className="text-xs text-slate-500">Tulis ringkas masalah utama Anda.</p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="help-category">Kategori</Label>
              <select
                id="help-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as typeof category)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
              >
                {CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="help-message">Pesan</Label>
              <textarea
                id="help-message"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={7}
                maxLength={5000}
                placeholder="Jelaskan masalahnya, langkah yang sudah dicoba, dan kapan kejadian ini terjadi..."
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
              />
              <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
                <span>Minimal 5 karakter.</span>
                <span>{message.length}/5000</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <p className="text-xs leading-5 text-slate-500">
                Pastikan data yang dikirim tidak mengandung informasi sensitif.
              </p>
              <Button type="button" onClick={() => void submitTicket()} disabled={sending}>
                {sending ? (
                  <>
                    <LoaderCircle size={15} className="animate-spin" />
                    Mengirim...
                  </>
                ) : (
                  <>
                    <Send size={15} />
                    Kirim laporan
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Tips agar cepat ditangani</CardTitle>
              <CardDescription>
                Informasi yang jelas membantu tim memahami masalah lebih cepat.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3 text-sm text-slate-600">
                <li className="flex gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-100 text-[11px] font-semibold text-brand-700">1</span>
                  <span>Tulis subjek yang spesifik, misalnya fitur atau halaman yang bermasalah.</span>
                </li>
                <li className="flex gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-100 text-[11px] font-semibold text-brand-700">2</span>
                  <span>Sertakan langkah kejadian agar masalah bisa dicoba ulang.</span>
                </li>
                <li className="flex gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-100 text-[11px] font-semibold text-brand-700">3</span>
                  <span>Jika terkait pembayaran/akun, sebutkan waktu kejadian dan detail yang relevan.</span>
                </li>
              </ul>
            </CardContent>
          </Card>

          <Card className="overflow-hidden">
            <CardHeader className="border-b border-slate-100">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <CardTitle>Riwayat laporan</CardTitle>
                  <CardDescription className="mt-1">
                    Pantau status laporan yang pernah Anda kirim.
                  </CardDescription>
                </div>
                {!loading ? (
                  <Badge tone="neutral">{tickets.length} laporan</Badge>
                ) : null}
              </div>
            </CardHeader>
            <CardContent className="pt-5">
              {loading ? (
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-6 text-sm text-slate-500">
                  <LoaderCircle size={16} className="animate-spin" />
                  Memuat riwayat laporan...
                </div>
              ) : tickets.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-5 py-10 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-slate-400 shadow-sm ring-1 ring-slate-200">
                    <MessageSquarePlus className="h-5 w-5" />
                  </div>
                  <p className="mt-4 text-sm font-medium text-slate-900">Belum ada laporan</p>
                  <p className="mt-1 text-sm text-slate-500">
                    Laporan yang Anda kirim akan muncul di sini.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {tickets.map((t) => (
                    <div
                      key={t.id}
                      className="rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-slate-300 hover:shadow-sm"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-slate-900">{t.subject}</p>
                          <p className="mt-1 text-xs text-slate-500">
                            {CATEGORY_OPTIONS.find((c) => c.value === t.category)?.label ?? t.category}
                            {" · "}
                            {formatDate(t.created_at)}
                          </p>
                        </div>
                        <Badge tone={statusTone(t.status)}>{statusLabel(t.status)}</Badge>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                        <span>{t.message_count} pesan</span>
                        <span className="text-slate-300">•</span>
                        <span>Update terakhir {formatDate(t.last_message_at || t.updated_at)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
