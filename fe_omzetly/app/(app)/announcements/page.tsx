"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarClock, Eye, Megaphone, Plus, Send } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Label,
  Select,
} from "@/components/ui";
import { Banner, KpiCard, KpiGrid, PageHeader } from "@/components/layout/page-primitives";
import { redirectToLogin } from "@/lib/api/proxy";
import { formatDateTime } from "@/lib/format";

type Audience = "all" | "free" | "pro" | "enterprise";
type AnnouncementType = "info" | "maintenance" | "feature" | "warning";
type AnnouncementStatus = "draft" | "scheduled" | "sent";

type Announcement = {
  id: string;
  title: string;
  message: string;
  type: AnnouncementType;
  audience: Audience;
  status: AnnouncementStatus;
  scheduledAt: string | null;
  sentAt: string | null;
  createdAt: string;
};

type ApiAnnouncement = {
  id: string;
  title: string;
  body: string;
  type: string | null;
  audience: string;
  is_active: boolean;
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
};

const audienceLabel: Record<Audience, string> = {
  all: "Semua pengguna",
  free: "Paket Free",
  pro: "Paket Pro",
  enterprise: "Paket Enterprise",
};

const announcementTypeLabel: Record<AnnouncementType, string> = {
  info: "Info",
  maintenance: "Maintenance",
  feature: "Fitur baru",
  warning: "Peringatan",
};

function announcementTypeTone(type: AnnouncementType) {
  if (type === "maintenance") return "warning" as const;
  if (type === "feature") return "success" as const;
  if (type === "warning") return "danger" as const;
  return "info" as const;
}

function mapAudienceFromApi(audience: string): Audience {
  if (audience === "free" || audience === "pro" || audience === "enterprise") return audience;
  return "all";
}

function mapTypeFromApi(type: string | null): AnnouncementType {
  if (type === "maintenance" || type === "feature" || type === "warning") return type;
  return "info";
}

function mapAnnouncement(row: ApiAnnouncement): Announcement {
  const now = Date.now();
  const startsAt = row.starts_at ? new Date(row.starts_at).getTime() : null;
  const scheduled = row.is_active && startsAt !== null && startsAt > now;
  const status: AnnouncementStatus = scheduled ? "scheduled" : row.is_active ? "sent" : "draft";
  return {
    id: row.id,
    title: row.title,
    message: row.body,
    type: mapTypeFromApi(row.type),
    audience: mapAudienceFromApi(row.audience),
    status,
    scheduledAt: scheduled ? row.starts_at : null,
    sentAt: !scheduled && row.is_active ? row.starts_at ?? row.created_at : null,
    createdAt: row.created_at,
  };
}

const statusLabel: Record<AnnouncementStatus, string> = {
  draft: "Draft",
  scheduled: "Terjadwal",
  sent: "Terkirim",
};

function statusTone(status: AnnouncementStatus) {
  if (status === "sent") return "success" as const;
  if (status === "scheduled") return "info" as const;
  return "neutral" as const;
}

type FormState = {
  title: string;
  message: string;
  type: AnnouncementType;
  audience: Audience;
  scheduleMode: "now" | "schedule" | "draft";
  scheduledAt: string;
};

const emptyForm: FormState = {
  title: "",
  message: "",
  type: "info",
  audience: "all",
  scheduleMode: "draft",
  scheduledAt: "",
};

async function tryFetchAnnouncements(): Promise<Announcement[]> {
  const res = await fetch("/api/backend/platform/announcements", { cache: "no-store", credentials: "include" });
  if (res.status === 401) { redirectToLogin(); throw new Error("Sesi berakhir."); }
  const payload = (await res.json().catch(() => null)) as { data?: ApiAnnouncement[]; error?: { message?: string } } | null;
  if (!res.ok) throw new Error(payload?.error?.message ?? `Gagal memuat pengumuman (${res.status})`);
  return Array.isArray(payload?.data) ? payload.data.map(mapAnnouncement) : [];
}

export default function AnnouncementsPage() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [preview, setPreview] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | AnnouncementStatus>("all");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      setItems(await tryFetchAnnouncements());
    } catch (e) {
      setItems([]);
      setError(e instanceof Error ? e.message : "Gagal memuat pengumuman.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // Muat data awal dari backend.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      const matchQuery = !q || `${item.title} ${item.message} ${audienceLabel[item.audience]}`.toLowerCase().includes(q);
      const matchStatus = statusFilter === "all" || item.status === statusFilter;
      return matchQuery && matchStatus;
    });
  }, [items, query, statusFilter]);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function submit() {
    if (!form.title.trim() || !form.message.trim()) {
      setError("Judul dan pesan wajib diisi.");
      return;
    }
    if (form.scheduleMode === "schedule" && !form.scheduledAt) {
      setError("Pilih waktu jadwal kirim.");
      return;
    }

    setBusy(true);
    setError(null);
    setNotice(null);
    const status: AnnouncementStatus = form.scheduleMode === "now" ? "sent" : form.scheduleMode === "schedule" ? "scheduled" : "draft";

    try {
      const res = await fetch("/api/backend/platform/announcements", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.title.trim(),
          body: form.message.trim(),
          type: form.type,
          audience: form.audience,
          isActive: status !== "draft",
          startsAt: form.scheduleMode === "schedule" ? new Date(form.scheduledAt).toISOString() : new Date().toISOString(),
          endsAt: null,
        }),
      });
      const payload = (await res.json().catch(() => null)) as { data?: ApiAnnouncement; error?: { message?: string } } | null;
      if (res.status === 401) { redirectToLogin(); return; }
      if (!res.ok || !payload?.data) {
        throw new Error(payload?.error?.message ?? `Gagal menyimpan pengumuman (${res.status}).`);
      }
      setItems((prev) => [mapAnnouncement(payload.data as ApiAnnouncement), ...prev]);
      setNotice(status === "sent" ? "Pengumuman dikirim." : status === "scheduled" ? "Pengumuman dijadwalkan." : "Draft pengumuman disimpan.");
      setForm(emptyForm);
      setPreview(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menyimpan pengumuman.");
    } finally {
      setBusy(false);
    }
  }

  const counts = {
    draft: items.filter((item) => item.status === "draft").length,
    scheduled: items.filter((item) => item.status === "scheduled").length,
    sent: items.filter((item) => item.status === "sent").length,
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Broadcast"
        title="Pengumuman massal"
        description="Buat pengumuman, pilih target audiens, jadwalkan pengiriman, dan pantau riwayat."
      />

      {loading ? <Banner tone="info">Memuat pengumuman…</Banner> : null}
      {error ? <Banner tone="danger">{error}</Banner> : null}
      {notice ? <Banner tone="success">{notice}</Banner> : null}

      <KpiGrid className="sm:grid-cols-3 xl:grid-cols-3">
        <KpiCard label="Draft" value={counts.draft} icon={<Megaphone className="h-5 w-5" />} tone="amber" />
        <KpiCard label="Terjadwal" value={counts.scheduled} icon={<CalendarClock className="h-5 w-5" />} tone="sky" />
        <KpiCard label="Terkirim" value={counts.sent} icon={<Send className="h-5 w-5" />} tone="emerald" />
      </KpiGrid>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Plus className="h-4 w-4" /> Buat pengumuman</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="ann-title">Judul</Label>
              <Input id="ann-title" value={form.title} onChange={(e) => update("title", e.target.value)} placeholder="Contoh: Pembaruan fitur laporan" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ann-message">Pesan</Label>
              <textarea id="ann-message" className="min-h-[140px] w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-400" value={form.message} onChange={(e) => update("message", e.target.value)} placeholder="Tulis isi pengumuman..." />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="ann-audience">Target audiens</Label>
                <Select id="ann-audience" value={form.audience} onChange={(e) => update("audience", e.target.value as Audience)}>
                  {Object.entries(audienceLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="ann-type">Jenis pengumuman</Label>
                <Select id="ann-type" value={form.type} onChange={(e) => update("type", e.target.value as AnnouncementType)}>
                  {Object.entries(announcementTypeLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </Select>
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="ann-mode">Mode kirim</Label>
                <Select id="ann-mode" value={form.scheduleMode} onChange={(e) => update("scheduleMode", e.target.value as FormState["scheduleMode"])}>
                  <option value="draft">Simpan sebagai draft</option>
                  <option value="schedule">Jadwalkan</option>
                  <option value="now">Kirim sekarang</option>
                </Select>
              </div>
            </div>
            {form.scheduleMode === "schedule" ? (
              <div className="space-y-2">
                <Label htmlFor="ann-schedule">Jadwal kirim</Label>
                <Input id="ann-schedule" type="datetime-local" value={form.scheduledAt} onChange={(e) => update("scheduledAt", e.target.value)} />
              </div>
            ) : null}

            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="secondary" onClick={() => setPreview((v) => !v)}>
                <Eye className="h-4 w-4" /> {preview ? "Sembunyikan preview" : "Preview"}
              </Button>
              <Button type="button" onClick={() => void submit()} disabled={busy}>
                {form.scheduleMode === "now" ? <Send className="h-4 w-4" /> : <CalendarClock className="h-4 w-4" />}
                {form.scheduleMode === "now" ? "Kirim sekarang" : form.scheduleMode === "schedule" ? "Jadwalkan" : "Simpan draft"}
              </Button>
            </div>

            {preview ? (
              <div className="rounded-xl border border-brand-200 bg-brand-50/40 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-brand-600">Preview</p>
                <p className="mt-2 text-base font-semibold text-slate-900">{form.title || "(Judul pengumuman)"}</p>
                <p className="mt-1 text-xs text-slate-500">{announcementTypeLabel[form.type]} · Target: {audienceLabel[form.audience]}{form.scheduleMode === "schedule" && form.scheduledAt ? ` · Jadwal: ${formatDateTime(form.scheduledAt)}` : ""}</p>
                <p className="mt-3 whitespace-pre-wrap text-sm text-slate-700">{form.message || "(Isi pesan akan tampil di sini)"}</p>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2"><Megaphone className="h-4 w-4" /> Riwayat pengumuman</CardTitle>
              <Badge tone="neutral">{filtered.length} item</Badge>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input placeholder="Cari pengumuman..." value={query} onChange={(e) => setQuery(e.target.value)} />
              <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as "all" | AnnouncementStatus)} aria-label="Filter status pengumuman">
                <option value="all">Semua status</option>
                <option value="draft">Draft</option>
                <option value="scheduled">Terjadwal</option>
                <option value="sent">Terkirim</option>
              </Select>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {filtered.length === 0 ? (
              <EmptyState icon={<Megaphone className="h-6 w-6" />} title="Belum ada pengumuman" description="Buat pengumuman pertama dari form di samping." />
            ) : (
              filtered.map((item) => (
                <div key={item.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900">{item.title}</p>
                      <p className="mt-1 text-xs text-slate-500">Target: {audienceLabel[item.audience]}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={announcementTypeTone(item.type)}>{announcementTypeLabel[item.type]}</Badge>
                      <Badge tone={statusTone(item.status)}>{statusLabel[item.status]}</Badge>
                    </div>
                  </div>
                  <p className="mt-2 line-clamp-2 text-sm text-slate-600">{item.message}</p>
                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-400">
                    <span>Dibuat: {formatDateTime(item.createdAt)}</span>
                    {item.scheduledAt ? <span>Jadwal: {formatDateTime(item.scheduledAt)}</span> : null}
                    {item.sentAt ? <span>Terkirim: {formatDateTime(item.sentAt)}</span> : null}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
