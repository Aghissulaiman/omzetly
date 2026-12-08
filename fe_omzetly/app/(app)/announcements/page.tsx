"use client";

import { useState } from "react";
import { Megaphone, Send } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
} from "@/components/ui";
import { formatDateTime } from "@/lib/format";

type Announcement = {
  id: string;
  title: string;
  message: string;
  target: string;
  status: "sent" | "draft";
  createdAt: string;
};

const seed: Announcement[] = [
  {
    id: "a1",
    title: "Pembaruan fitur laporan",
    message: "Kini laporan harian bisa diekspor ke CSV langsung dari dashboard.",
    target: "Semua pengguna",
    status: "sent",
    createdAt: "2026-05-15T10:00:00+07:00",
  },
  {
    id: "a2",
    title: "Promo upgrade Pro",
    message: "Dapatkan diskon 20% untuk upgrade ke paket Pro bulan ini. Gunakan kode OMZETLYPRO.",
    target: "Paket Free & Basic",
    status: "sent",
    createdAt: "2026-05-10T09:00:00+07:00",
  },
];

export default function AnnouncementsPage() {
  const [items, setItems] = useState<Announcement[]>(seed);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [target, setTarget] = useState("Semua pengguna");
  const [notice, setNotice] = useState<string | null>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const t = title.trim();
    const m = message.trim();
    if (!t || !m) return;
    const item: Announcement = {
      id: `a${Date.now()}`,
      title: t,
      message: m,
      target,
      status: "sent",
      createdAt: new Date().toISOString(),
    };
    setItems((prev) => [item, ...prev]);
    setTitle("");
    setMessage("");
    setTarget("Semua pengguna");
    setNotice("Pengumuman berhasil dikirim ke pengguna.");
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
          Broadcast
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Pengumuman massal</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">
          Kirim informasi penting ke pengguna aplikasi Omzetly.
        </p>
      </div>

      {notice ? (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-slate-500" />
              <CardTitle>Buat pengumuman</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="ann-title">Judul</Label>
                <Input
                  id="ann-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Judul pengumuman"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ann-target">Target penerima</Label>
                <select
                  id="ann-target"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                >
                  <option>Semua pengguna</option>
                  <option>Paket Free & Basic</option>
                  <option>Paket Pro</option>
                  <option>Owner saja</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="ann-message">Pesan</Label>
                <textarea
                  id="ann-message"
                  className="min-h-[140px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-brand-500 placeholder:text-slate-400 focus:ring-2"
                  placeholder="Tulis isi pengumuman..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" disabled={!title.trim() || !message.trim()}>
                <Send className="h-4 w-4" /> Kirim pengumuman
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <CardTitle>Riwayat pengumuman</CardTitle>
              <Badge tone="neutral">{items.length} item</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {items.map((item) => (
              <div key={item.id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">{item.title}</p>
                    <p className="mt-1 text-sm leading-relaxed text-slate-600">{item.message}</p>
                  </div>
                  <Badge tone={item.status === "sent" ? "success" : "neutral"}>
                    {item.status === "sent" ? "Terkirim" : "Draft"}
                  </Badge>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                  <span className="rounded-full bg-slate-100 px-2 py-1">{item.target}</span>
                  <span>{formatDateTime(item.createdAt)}</span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
