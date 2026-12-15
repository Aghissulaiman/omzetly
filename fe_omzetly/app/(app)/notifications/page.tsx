"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, EmptyState } from "@/components/ui";
import { PageHeader } from "@/components/layout/page-primitives";
import { redirectToLogin } from "@/lib/api/proxy";
import { formatDateTime } from "@/lib/format";

type NotificationItem = {
  id: string;
  title: string;
  message?: string;
  createdAt: string;
  read?: boolean;
};

async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(path, { credentials: "include", cache: "no-store" });
  const payload = (await res.json().catch(() => null)) as { success?: boolean; data?: T; error?: { message?: string } } | null;
  if (res.status === 401) {
    redirectToLogin();
    throw new Error("Sesi sudah berakhir.");
  }
  if (!res.ok || !payload?.success) throw new Error(payload?.error?.message ?? `Request gagal (${res.status})`);
  return payload.data as T;
}

export default function NotificationsPage() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      setLoading(true);
      setError(null);
      try {
        // Placeholder: try to fetch from a possible endpoint; if not exists, show empty
        const data = await apiGet<NotificationItem[]>("/api/backend/platform/notifications");
        setItems(Array.isArray(data) ? data : []);
      } catch (e) {
        // If endpoint doesn't exist yet, just show empty list
        setItems([]);
        setError(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader title="Notifikasi" description="Daftar notifikasi untuk akun Anda." />
      {error ? <div className="text-sm text-rose-600">{error}</div> : null}
      <Card>
        <CardHeader>
          <CardTitle>Semua Notifikasi</CardTitle>
          <CardDescription>Klik item untuk melihat detail.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-slate-500">Memuat...</p>
          ) : items.length === 0 ? (
            <EmptyState title="Belum ada notifikasi" description="Notifikasi akan muncul di sini." />
          ) : (
            <div className="space-y-2">
              {items.map((n) => (
                <Link key={n.id} href={`/notifications/${n.id}`} className="block rounded-lg border border-slate-200 p-3 hover:bg-slate-50">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-slate-900">{n.title}</p>
                      {n.message ? <p className="mt-1 text-xs text-slate-500 line-clamp-2">{n.message}</p> : null}
                    </div>
                    <span className="text-xs text-slate-400">{formatDateTime(n.createdAt)}</span>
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
