"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import { Bell, CheckCheck, RefreshCw } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState } from "@/components/ui";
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

export default function NotificationsPage() {
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const data = await api<NotificationRow[]>("/notifications?limit=100");
      setItems(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat notifikasi.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  async function markAllRead() {
    setBusy(true);
    try {
      await api("/notifications/read-all", { method: "POST" });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menandai notifikasi.");
    } finally {
      setBusy(false);
    }
  }

  async function markRead(id: string) {
    try {
      await api(`/notifications/${encodeURIComponent(id)}/read`, { method: "PATCH" });
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read_at: n.read_at ?? new Date().toISOString() } : n)));
    } catch {
      // ignore
    }
  }

  const unread = items.filter((n) => !n.read_at).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">Notifikasi</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Notifikasi</h1>
          <p className="mt-2 text-sm text-slate-600">Info dari admin/langganan dan aktivitas penting akun Anda.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" variant="secondary" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
          <Button type="button" variant="secondary" onClick={() => void markAllRead()} disabled={busy || unread === 0}>
            <CheckCheck className="h-4 w-4" /> Tandai semua dibaca
          </Button>
        </div>
      </div>

      {error ? <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}

      <Card>
        <CardHeader className="flex flex-wrap flex-row items-center justify-between gap-3">
          <CardTitle>Daftar notifikasi</CardTitle>
          <Badge tone={unread > 0 ? "warning" : "neutral"}>{unread} belum dibaca</Badge>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-slate-500">Memuat notifikasi...</p>
          ) : items.length === 0 ? (
            <EmptyState icon={<Bell className="h-6 w-6" />} title="Belum ada notifikasi" description="Notifikasi dari admin akan muncul di sini." />
          ) : (
            <div className="space-y-2">
              {items.map((n) => (
                <Link
                  key={n.id}
                  href={`/notifications/${n.id}` as Route}
                  onClick={() => { if (!n.read_at) void markRead(n.id); }}
                  className={`block rounded-xl border p-4 transition hover:bg-slate-50 ${n.read_at ? "border-slate-200 bg-white" : "border-brand-200 bg-brand-50/40"}`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className={`text-sm ${n.read_at ? "font-medium text-slate-800" : "font-semibold text-slate-900"}`}>{n.title}</p>
                        {!n.read_at ? <span className="inline-block h-2 w-2 rounded-full bg-brand-500" /> : null}
                        {n.type ? <Badge tone="neutral">{n.type}</Badge> : null}
                      </div>
                      <p className="mt-1 line-clamp-2 text-sm text-slate-600">{n.message}</p>
                    </div>
                    <p className="shrink-0 text-xs text-slate-500">{formatDateTime(n.created_at)}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
