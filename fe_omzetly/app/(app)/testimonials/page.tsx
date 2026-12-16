"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, Star } from "lucide-react";
import { Badge, Card, CardContent, CardHeader, CardTitle, EmptyState, Input, Select } from "@/components/ui";
import { Banner, KpiCard, KpiGrid, PageHeader } from "@/components/layout/page-primitives";
import { formatDateTime } from "@/lib/format";
import { redirectToLogin } from "@/lib/api/proxy";

type Row = {
  id: string;
  rating: number;
  comment: string | null;
  is_published: boolean;
  created_at: string;
  user_name: string | null;
  user_email: string | null;
  tenant_name: string | null;
};

function Stars({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5 text-amber-400" aria-label={`Rating ${rating} dari 5`}>
      {Array.from({ length: 5 }).map((_, i) => (
        <Star key={i} size={14} className={i < rating ? "fill-amber-400 text-amber-400" : "text-slate-300"} />
      ))}
      <span className="ml-1 text-xs font-medium text-slate-600">{rating}/5</span>
    </div>
  );
}

export default function TestimonialsPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [ratingFilter, setRatingFilter] = useState("all");
  const [summary, setSummary] = useState({ total: 0, averageRating: 0, fiveStar: 0, published: 0 });

  useEffect(() => {
    let active = true;
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({ limit: "100" });
        if (ratingFilter !== "all") params.set("rating", ratingFilter);
        const [listRes, sumRes] = await Promise.all([
          fetch(`/api/backend/platform/testimonials?${params.toString()}`, { cache: "no-store", credentials: "include" }),
          fetch(`/api/backend/platform/testimonials/summary`, { cache: "no-store", credentials: "include" }),
        ]);
        if (listRes.status === 401 || sumRes.status === 401) { redirectToLogin(); return; }
        const listPayload = await listRes.json().catch(() => null) as { data?: Row[]; error?: { message?: string } } | null;
        const sumPayload = await sumRes.json().catch(() => null) as { data?: typeof summary } | null;
        if (!listRes.ok) throw new Error(listPayload?.error?.message ?? `Gagal memuat ulasan (${listRes.status})`);
        if (active) {
          setRows(Array.isArray(listPayload?.data) ? listPayload.data : []);
          if (sumPayload?.data) setSummary(sumPayload.data);
        }
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Gagal memuat ulasan.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [ratingFilter]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      `${r.user_name ?? ""} ${r.user_email ?? ""} ${r.tenant_name ?? ""} ${r.comment ?? ""}`.toLowerCase().includes(q),
    );
  }, [rows, query]);

  return (
    <div className="space-y-6">
      <PageHeader title="Ulasan Pengguna" description="Lihat rating dan komentar yang dikirim pengguna dari Pusat Bantuan." />

      {error ? <Banner tone="danger">{error}</Banner> : null}

      <KpiGrid>
        <KpiCard label="Total ulasan" value={summary.total} icon={<Star size={18} />} />
        <KpiCard label="Rating rata-rata" value={summary.averageRating ? summary.averageRating.toFixed(2) : "-"} icon={<Star size={18} />} tone="amber" />
        <KpiCard label="Bintang 5" value={summary.fiveStar} icon={<Star size={18} />} tone="emerald" />
        <KpiCard label="Dipublikasikan" value={summary.published} icon={<Star size={18} />} tone="violet" />
      </KpiGrid>

      <Card>
        <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>Daftar ulasan</CardTitle>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <div className="relative sm:w-64">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari nama/email/komentar..." className="pl-8" />
            </div>
            <Select value={ratingFilter} onChange={(e) => setRatingFilter(e.target.value)} className="sm:w-40">
              <option value="all">Semua rating</option>
              <option value="5">5 bintang</option>
              <option value="4">4 bintang</option>
              <option value="3">3 bintang</option>
              <option value="2">2 bintang</option>
              <option value="1">1 bintang</option>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-slate-500">Memuat ulasan...</p>
          ) : filtered.length === 0 ? (
            <EmptyState title="Belum ada ulasan" description="Ulasan dari pengguna akan muncul di sini." />
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                    <th className="px-3 py-2">Pengguna</th>
                    <th className="px-3 py-2">Tenant</th>
                    <th className="px-3 py-2">Rating</th>
                    <th className="px-3 py-2">Komentar</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Tanggal</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r) => (
                    <tr key={r.id} className="border-b border-slate-100 align-top">
                      <td className="px-3 py-3">
                        <p className="font-medium text-slate-900">{r.user_name || "-"}</p>
                        <p className="text-xs text-slate-500">{r.user_email || "-"}</p>
                      </td>
                      <td className="px-3 py-3 text-slate-700">{r.tenant_name || "-"}</td>
                      <td className="px-3 py-3"><Stars rating={Number(r.rating) || 0} /></td>
                      <td className="px-3 py-3 max-w-md text-slate-700 whitespace-pre-wrap">{r.comment || <span className="text-slate-400">(tanpa komentar)</span>}</td>
                      <td className="px-3 py-3">
                        <Badge tone={r.is_published ? "success" : "neutral"}>{r.is_published ? "Publik" : "Tersembunyi"}</Badge>
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-500 whitespace-nowrap">{formatDateTime(r.created_at)}</td>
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
