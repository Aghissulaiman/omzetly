"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import { useParams } from "next/navigation";
import { ArrowLeft, Bell } from "lucide-react";
import { Badge, Card, CardContent, CardHeader, CardTitle, EmptyState } from "@/components/ui";
import { formatDateTime } from "@/lib/format";

type NotificationRow = {
  id: string;
  tenant_id: string;
  title: string;
  message: string;
  type: string;
  created_at: string;
  read_at: string | null;
};

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api/backend${path}`, { credentials: "include", cache: "no-store", ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } });
  const payload = await res.json().catch(() => null) as any;
  if (!res.ok || !payload?.success) throw new Error(payload?.error?.message ?? `Request gagal (${res.status})`);
  return payload.data as T;
}

export default function NotificationDetailPage() {
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === "string" ? params.id : "";
  const [item, setItem] = useState<NotificationRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true); setError(null);
      try {
        const data = await api<NotificationRow>(`/notifications/${encodeURIComponent(id)}`);
        if (!active) return;
        setItem(data ?? null);
        void fetch(`/api/backend/notifications/${encodeURIComponent(id)}/read`, { method: "PATCH", credentials: "include" }).catch(() => null);
      } catch (e) {
        if (!active) return;
        setError(e instanceof Error ? e.message : "Gagal memuat notifikasi.");
      } finally {
        if (active) setLoading(false);
      }
    }
    if (id) void load();
    return () => { active = false; };
  }, [id]);

  return (
    <div className="space-y-5">
      <div>
        <Link href={"/notifications" as Route} className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900">
          <ArrowLeft className="h-4 w-4" /> Kembali ke notifikasi
        </Link>
        <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">Detail notifikasi</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">{item?.title ?? "Notifikasi"}</h1>
      </div>

      {error ? <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle>{item?.title ?? "..."}</CardTitle>
            {item?.type ? <Badge tone="neutral">{item.type}</Badge> : null}
            {item ? <Badge tone={item.read_at ? "neutral" : "warning"}>{item.read_at ? "Dibaca" : "Belum dibaca"}</Badge> : null}
          </div>
          {item?.created_at ? <p className="mt-1 text-xs text-slate-500">{formatDateTime(item.created_at)}</p> : null}
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-slate-500">Memuat...</p>
          ) : !item ? (
            <EmptyState icon={<Bell className="h-6 w-6" />} title="Notifikasi tidak ditemukan" description="Notifikasi mungkin sudah dihapus." />
          ) : (
            <div className="whitespace-pre-wrap text-sm leading-6 text-slate-700">{item.message}</div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
