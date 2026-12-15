"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, LoaderCircle, MessageSquarePlus, Send, Star } from "lucide-react";
import { apiGet, apiSend } from "@/lib/api/browser";
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Label } from "@/components/ui";

type MyTestimonial = {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string;
} | null;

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
    case "open": return "Dibuka";
    case "in_progress": return "Diproses";
    case "resolved": return "Selesai";
    case "closed": return "Ditutup";
    default: return status;
  }
}

function statusClass(status: string) {
  switch (status) {
    case "open": return "bg-amber-100 text-amber-700";
    case "in_progress": return "bg-blue-100 text-blue-700";
    case "resolved": return "bg-emerald-100 text-emerald-700";
    case "closed": return "bg-slate-100 text-slate-600";
    default: return "bg-slate-100 text-slate-600";
  }
}

function formatDate(value?: string | null) {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
}

function StarRating({ value, onChange, disabled }: { value: number; onChange: (v: number) => void; disabled?: boolean }) {
  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          disabled={disabled}
          onClick={() => onChange(n)}
          className={`rounded p-1 transition ${disabled ? "cursor-default" : "hover:scale-105"}`}
          aria-label={`Rating ${n}`}
        >
          <Star size={22} className={n <= value ? "fill-amber-400 text-amber-400" : "text-slate-300"} />
        </button>
      ))}
      <span className="ml-2 text-xs text-slate-500">{value > 0 ? `${value}/5` : "Pilih rating"}</span>
    </div>
  );
}

export function HelpView() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [myReview, setMyReview] = useState<MyTestimonial>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [savingReview, setSavingReview] = useState(false);

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState<(typeof CATEGORY_OPTIONS)[number]["value"]>("bug");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [reviewRes, ticketsRes] = await Promise.all([
        apiGet<MyTestimonial>("/testimonials/me"),
        apiGet<Ticket[]>("/support/tickets?limit=20"),
      ]);
      setMyReview(reviewRes.data ?? null);
      if (reviewRes.data) {
        setRating(reviewRes.data.rating);
        setComment(reviewRes.data.comment ?? "");
      }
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

  async function submitReview() {
    if (myReview) return;
    if (rating < 1 || rating > 5) {
      setError("Pilih rating 1 sampai 5 bintang.");
      return;
    }
    setSavingReview(true);
    setError("");
    setNotice("");
    try {
      const res = await apiSend<MyTestimonial>("/testimonials", "POST", {
        rating,
        comment: comment.trim() || null,
      });
      setMyReview(res.data ?? { id: "local", rating, comment: comment.trim() || null, created_at: new Date().toISOString() });
      setNotice("Terima kasih! Ulasan Anda berhasil dikirim.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengirim ulasan.");
    } finally {
      setSavingReview(false);
    }
  }

  async function submitTicket() {
    const s = subject.trim();
    const m = message.trim();
    if (s.length < 5) { setError("Subjek minimal 5 karakter."); return; }
    if (m.length < 5) { setError("Pesan laporan minimal 5 karakter."); return; }
    setSending(true);
    setError("");
    setNotice("");
    try {
      await apiSend("/support/tickets", "POST", { subject: s, category, priority: "normal", message: m });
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
    <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-slate-400">Bantuan</p>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">Pusat Bantuan</h1>
        <p className="mt-1 text-sm text-slate-500">Laporkan masalah, kirim saran, atau beri ulasan pengalaman Anda menggunakan Omzetly.</p>
      </div>

      {error ? (
        <div className="flex gap-2 rounded-lg border border-red-100 bg-red-50 px-3 py-2.5 text-sm text-red-700">
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          <p>{error}</p>
        </div>
      ) : null}
      {notice ? (
        <div className="flex gap-2 rounded-lg border border-emerald-100 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-700">
          <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
          <p>{notice}</p>
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[1fr_1.1fr]">
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Star size={18} className="text-amber-500" />Beri ulasan</CardTitle>
              <CardDescription>
                {myReview
                  ? "Terima kasih, Anda sudah memberikan ulasan. Satu akun hanya bisa memberi ulasan satu kali."
                  : "Bagaimana pengalaman Anda menggunakan Omzetly? Ulasan Anda membantu kami berkembang."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {loading ? (
                <div className="flex items-center gap-2 text-sm text-slate-500"><LoaderCircle size={16} className="animate-spin" />Memuat...</div>
              ) : (
                <>
                  <div>
                    <Label>Rating</Label>
                    <div className="mt-2">
                      <StarRating value={rating} onChange={setRating} disabled={!!myReview} />
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="review-comment">Komentar (opsional)</Label>
                    <textarea
                      id="review-comment"
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      disabled={!!myReview}
                      maxLength={1000}
                      rows={4}
                      placeholder="Ceritakan pengalaman Anda..."
                      className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50 disabled:text-slate-500"
                    />
                  </div>
                  {!myReview ? (
                    <Button type="button" onClick={() => void submitReview()} disabled={savingReview || rating < 1}>
                      {savingReview ? <><LoaderCircle size={15} className="animate-spin" />Mengirim...</> : "Kirim ulasan"}
                    </Button>
                  ) : (
                    <p className="text-xs text-slate-500">Dikirim pada {formatDate(myReview.created_at)}.</p>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><MessageSquarePlus size={18} className="text-blue-600" />Laporkan masalah</CardTitle>
              <CardDescription>Kirim laporan kendala atau pertanyaan. Admin akan menerima dan menindaklanjuti pesan Anda.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="help-subject">Subjek</Label>
                <Input id="help-subject" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Contoh: Tidak bisa simpan transaksi" className="mt-1.5" />
              </div>
              <div>
                <Label htmlFor="help-category">Kategori</Label>
                <select
                  id="help-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as typeof category)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                >
                  {CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="help-message">Pesan</Label>
                <textarea
                  id="help-message"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={5}
                  maxLength={5000}
                  placeholder="Jelaskan masalah yang Anda alami..."
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                />
              </div>
              <Button type="button" onClick={() => void submitTicket()} disabled={sending}>
                {sending ? <><LoaderCircle size={15} className="animate-spin" />Mengirim...</> : <><Send size={15} />Kirim laporan</>}
              </Button>
            </CardContent>
          </Card>
        </div>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Riwayat laporan</CardTitle>
            <CardDescription>Status laporan yang pernah Anda kirim.</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center gap-2 text-sm text-slate-500"><LoaderCircle size={16} className="animate-spin" />Memuat...</div>
            ) : tickets.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
                Belum ada laporan. Jika ada kendala, kirim laporan lewat form di samping.
              </div>
            ) : (
              <div className="space-y-3">
                {tickets.map((t) => (
                  <div key={t.id} className="rounded-xl border border-slate-200 bg-white px-4 py-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900">{t.subject}</p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {CATEGORY_OPTIONS.find((c) => c.value === t.category)?.label ?? t.category} · {formatDate(t.created_at)}
                        </p>
                      </div>
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusClass(t.status)}`}>
                        {statusLabel(t.status)}
                      </span>
                    </div>
                    <p className="mt-2 text-[11px] text-slate-400">{t.message_count} pesan · update {formatDate(t.last_message_at || t.updated_at)}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
