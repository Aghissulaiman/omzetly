"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { PageHeader } from "@/components/layout/page-primitives";
import { redirectToLogin } from "@/lib/api/proxy";
import { formatDateTime } from "@/lib/format";
import { ArrowLeft } from "lucide-react";

type NotificationDetail = {
  id: string;
  title: string;
  message?: string;
  body?: string;
  createdAt?: string;
  created_at?: string;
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

export default function NotificationDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params?.id;

  const [item, setItem] = useState<NotificationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await apiGet<NotificationDetail>(`/api/backend/platform/notifications/${id}`);
        setItem(data);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Gagal memuat notifikasi.");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Detail Notifikasi"
        description="Informasi lengkap notifikasi."
        actions={
          <Button variant="secondary" onClick={() => router.push("/notifications")}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Kembali
          </Button>
        }
      />
      {error ? <div className="text-sm text-rose-600">{error}</div> : null}
      <Card>
        <CardHeader>
          <CardTitle>{loading ? "Memuat..." : item?.title ?? "Notifikasi"}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading ? (
            <p className="text-sm text-slate-500">Memuat detail...</p>
          ) : !item ? (
            <p className="text-sm text-slate-500">Data tidak ditemukan.</p>
          ) : (
            <>
              <div className="text-xs text-slate-400">{formatDateTime(item.createdAt ?? item.created_at ?? "")}</div>
              <div className="whitespace-pre-wrap text-sm text-slate-700">{item.message ?? item.body ?? "-"}</div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
