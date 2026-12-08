"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui";

type PlatformUser = {
  id: string;
  email: string;
  displayName: string;
  scope: string;
  tenantId?: string | null;
  tenantName?: string | null;
  role: string;
};

export default function HomePage() {
  const router = useRouter();
  const [session, setSession] = useState<PlatformUser | null>(null);

  const load = async () => {
    try {
      const res = await fetch("/api/auth/session", {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.authenticated && json.user?.scope === "platform") {
        setSession(json.user);
      } else {
        router.replace("/login");
      }
    } catch (err) {
      console.error(err);
      router.replace("/login");
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-slate-500">Memuat sesi admin...</p>
      </div>
    );
  }

  if (!session) {
    return <div className="min-h-screen">Akses ditolak. <a href="/login">Masuk</a></div>;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Selamat Datang, Platform Admin</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-slate-700">
        <p>Anda login sebagai admin platform.</p>
        <ul>
          <li>Overview & Analitik - statistik total pengguna, GMV, MRR, grafik pertumbuhan harian</li>
          <li>Layanan & Keluhan - daftar tiket pelaporan, status, kategori, balasan admin, lampiran screenshot</li>
          <li>Akun & Akses - manajemen user & bisnis, suspend/aktifkan, reset password, login-sebagai-user</li>
          <li>Langganan & Keuangan - ringkasan pendapatan, manajemen paket & invoice, promo codes</li>
          <li>Broadcast - pengumuman massal ke aplikasi pengguna</li>
          <li>Keamanan & Audit - riwayat aktivitas admin, filter per action/entitas</li>
        </ul>
      </CardContent>
    </Card>
  );
}
