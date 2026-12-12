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
import { formatDateTime } from "@/lib/format";

type Audience = "all" | "free_basic" | "pro" | "new_users" | "inactive";
type AnnouncementStatus = "draft" | "scheduled" | "sent" | "failed";

type Announcement = {
  id: string;
  title: string;
  message: string;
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
  audience: string;
  is_active: boolean;
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
};

const audienceLabel: Record<Audience, string> = {
  all: "Semua pengguna",
  free_basic: "Paket Free & Basic",
  pro: "Paket Pro",
  new_users: "Pengguna baru (30 hari)",
  inactive: "Pengguna tidak aktif",
};

function mapAudienceToApi(audience: Audience): "all" | "free" | "pro" | "enterprise" {
  if (audience === "pro") return "pro";
  if (audience === "free_basic") return "free";
  return "all";
}

function mapAudienceFromApi(audience: string): Audience {
  if (audience === "pro") return "pro";
  if (audience === "free") return "free_basic";
  return "all";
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
  failed: "Gagal",
};

function statusTone(status: AnnouncementStatus) {
  if (status === "sent") return "success" as const;
  if (status === "scheduled") return "info" as const;
  if (status === "failed") return "danger" as const;
  return "neutral" as const;
}

const SEED: Announcement[] = [
  { id: "a1", title: "Pembaruan fitur laporan", message: "Kini laporan harian bisa diekspor ke CSV langsung dari dashboard.", audience: "all", status: "sent", scheduledAt: null, sentAt: "2026-05-15T10:00:00+07:00", createdAt: "2026-05-15T09:45:00+07:00" },
  { id: "a2", title: "Promo upgrade Pro", message: "Dapatkan diskon 20% untuk upgrade ke paket Pro bulan ini. Gunakan kode OMZETLYPRO.", audience: "free_basic", status: "sent", scheduledAt: null, sentAt: "2026-05-10T08:00:00+07:00", createdAt: "2026-05-09T16:00:00+07:00" },
  { id: "a3", title: "Maintenance terjadwal", message: "Akan ada maintenance pada 25 Mei 2026 pukul 01:00-03:00 WIB.", audience: "all", status: "scheduled", scheduledAt: "2026-05-25T01:00:00+07:00", sentAt: null, createdAt: "2026-05-18T11:00:00+07:00" },
];

type FormState = {
  title: string;
  message: string;
  audience: Audience;
  scheduleMode: "now" | "schedule" | "draft";
  scheduledAt: string;
};

const emptyForm: FormState = {
  title: "",
  message: "",
  audience: "all",
  scheduleMode: "draft",
  scheduledAt: "",
};

async function tryFetchAnnouncements(): Promise<Announcement[] | null> {
  try {
    const res = await fetch("/api/backend/platform/announcements", { cache: "no-store", credentials: "include" });
    if (!res.ok) return null;
    const payload = (await res.json()) as { data?: ApiAnnouncement[] };
    return Array.isArray(payload.data) ? payload.data.map(mapAnnouncement) : null;
  } catch {
    return null;
  }
}

export default function AnnouncementsPage() {
  const [items, setItems] = useState<Announcement[]>(SEED);
  const [source, setSource] = useState<"demo" | "api">("demo");
  const [form, setForm] = useState<FormState>(emptyForm);
  const [preview, setPreview] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | AnnouncementStatus>("all");
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      const data = await tryFetchAnnouncements();
      if (!active || !data || data.length === 0) return;
      setItems(data);
      setSource("api");
    })();
    return () => { active = false; };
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
      setNotice("Judul dan pesan wajib diisi.");
      return;
    }
    if (form.scheduleMode === "schedule" && !form.scheduledAt) {
      setNotice("Pilih waktu jadwal kirim.");
      return;
    }

    setBusy(true);
    setNotice(null);
    const now = new Date().toISOString();
    const status: AnnouncementStatus = form.scheduleMode === "now" ? "sent" : form.scheduleMode === "schedule" ? "scheduled" : "draft";
    const local: Announcement = {
      id: `local-${Date.now()}`,
      title: form.title.trim(),
      message: form.message.trim(),
      audience: form.audience,
      status,
      scheduledAt: form.scheduleMode === "schedule" ? new Date(form.scheduledAt).toISOString() : null,
      sentAt: status === "sent" ? now : null,
      createdAt: now,
    };

    try {
      const res = await fetch("/api/backend/platform/announcements", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: local.title,
          body: local.message,
          type: "info",
          audience: mapAudienceToApi(local.audience),
          isActive: status !== "draft",
          startsAt: local.scheduledAt ?? new Date().toISOString(),
          endsAt: null,
        }),
      });
      const payload = (await res.json().catch(() => null)) as { data?: ApiAnnouncement; error?: { message?: string } } | null;
      if (res.ok && payload?.data) {
        setItems((prev) => [mapAnnouncement(payload.data as ApiAnnouncement), ...prev]);
        setSource("api");
      } else {
        setItems((prev) => [local, ...prev]);
        if (!res.ok) setNotice(payload?.error?.message ?? `Gagal menyimpan ke backend (${res.status}). Ditampilkan lokal.`);
      }
    } catch {
      setItems((prev) => [local, ...prev]);
    }

    setNotice(status === "sent" ? "Pengumuman dikirim." : status === "scheduled" ? "Pengumuman dijadwalkan." : "Draft pengumuman disimpan.");
    setForm(emptyForm);
    setPreview(false);
    setBusy(false);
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

      {source === "demo" ? (
        <Banner tone="warning">
          Data contoh karena backend belum bisa dihubungi. Pengumuman baru tetap dicoba dikirim ke backend.
        </Banner>
      ) : null}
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
                <p className="mt-1 text-xs text-slate-500">Target: {audienceLabel[form.audience]}{form.scheduleMode === "schedule" && form.scheduledAt ? ` · Jadwal: ${formatDateTime(form.scheduledAt)}` : ""}</p>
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
                <option value="failed">Gagal</option>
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
                    <Badge tone={statusTone(item.status)}>{statusLabel[item.status]}</Badge>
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
