"use client";

import Link from "next/link";
import type { Route } from "next";
import { Suspense, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  KeyRound,
  LogIn,
  Mail,
  Phone,
  ShieldCheck,
  ShieldOff,
  User,
} from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { getUserById, type UserStatus } from "@/lib/admin/accounts";

function AccountDetailContent() {
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === "string" ? params.id : "";
  const initial = useMemo(() => getUserById(id), [id]);

  const [status, setStatus] = useState<UserStatus>(initial?.status ?? "active");
  const [notice, setNotice] = useState<string | null>(null);

  if (!initial) {
    return (
      <div className="space-y-4">
        <Link href={"/accounts" as Route} className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900">
          <ArrowLeft className="h-4 w-4" /> Kembali ke daftar user
        </Link>
        <Card>
          <CardContent className="pt-5">
            <EmptyState icon={<User className="h-6 w-6" />} title="User tidak ditemukan" description="Akun yang Anda cari tidak tersedia." />
          </CardContent>
        </Card>
      </div>
    );
  }

  const user = initial;

  function toggleStatus() {
    const next = status === "active" ? "suspended" : "active";
    setStatus(next);
    setNotice(next === "suspended" ? `Akun ${user.name} berhasil disuspend.` : `Akun ${user.name} berhasil diaktifkan kembali.`);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link href={"/accounts" as Route} className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900">
            <ArrowLeft className="h-4 w-4" /> Kembali ke daftar user
          </Link>
          <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">Detail akun</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">{user.name}</h1>
          <p className="mt-2 text-sm text-slate-600">{user.email}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={user.role === "owner" ? "info" : "neutral"}>{user.role === "owner" ? "Owner" : user.role}</Badge>
          {status === "active" ? <Badge tone="success">Aktif</Badge> : <Badge tone="danger">Suspend</Badge>}
        </div>
      </div>

      {notice ? (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[0.85fr_1.15fr]">
        <Card>
          <CardHeader>
            <CardTitle>Profil pengguna</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <User className="mt-0.5 h-4 w-4 text-slate-400" />
              <div>
                <p className="text-xs text-slate-500">Nama</p>
                <p className="font-medium text-slate-900">{user.name}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="mt-0.5 h-4 w-4 text-slate-400" />
              <div>
                <p className="text-xs text-slate-500">Email</p>
                <p className="font-medium text-slate-900">{user.email}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="mt-0.5 h-4 w-4 text-slate-400" />
              <div>
                <p className="text-xs text-slate-500">Telepon</p>
                <p className="font-medium text-slate-900">{user.phone}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Building2 className="mt-0.5 h-4 w-4 text-slate-400" />
              <div>
                <p className="text-xs text-slate-500">Bisnis</p>
                <p className="font-medium text-slate-900">{user.business}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CalendarDays className="mt-0.5 h-4 w-4 text-slate-400" />
              <div>
                <p className="text-xs text-slate-500">Bergabung</p>
                <p className="font-medium text-slate-900">{formatDate(user.joinedAt)}</p>
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <p className="text-xs text-slate-500">Paket</p>
              <p className="mt-1 font-semibold text-slate-900">{user.plan}</p>
              <p className="mt-2 text-xs text-slate-500">Login terakhir: {formatDate(user.lastLogin)}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Aksi admin</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-slate-600">
              Gunakan aksi ini untuk membantu pengguna. Semua aksi sensitif sebaiknya tercatat di audit log.
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-center gap-2 text-slate-900">
                  <KeyRound className="h-4 w-4 text-slate-500" />
                  <p className="font-medium">Reset password</p>
                </div>
                <p className="mt-2 text-sm text-slate-600">Kirim tautan reset password ke email pengguna.</p>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="mt-4"
                  onClick={() => setNotice(`Tautan reset password dikirim ke ${user.email}.`)}
                >
                  <KeyRound className="h-4 w-4" /> Kirim reset
                </Button>
              </div>

              <div className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-center gap-2 text-slate-900">
                  <LogIn className="h-4 w-4 text-slate-500" />
                  <p className="font-medium">Login sebagai user</p>
                </div>
                <p className="mt-2 text-sm text-slate-600">Masuk sebagai user untuk investigasi kendala (perlu integrasi backend).</p>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="mt-4"
                  onClick={() => setNotice(`Sesi impersonasi untuk ${user.name} disiapkan (butuh integrasi backend).`)}
                >
                  <LogIn className="h-4 w-4" /> Mulai sesi
                </Button>
              </div>
            </div>

            <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4">
              <div className="flex items-center gap-2 text-slate-900">
                {status === "active" ? <ShieldOff className="h-4 w-4 text-rose-600" /> : <ShieldCheck className="h-4 w-4 text-emerald-600" />}
                <p className="font-medium">{status === "active" ? "Suspend akun" : "Aktifkan akun"}</p>
              </div>
              <p className="mt-2 text-sm text-slate-600">
                {status === "active"
                  ? "Akun akan dinonaktifkan sementara dan tidak bisa login sampai diaktifkan kembali."
                  : "Akun akan diaktifkan kembali dan dapat login seperti biasa."}
              </p>
              <Button
                type="button"
                variant={status === "active" ? "danger" : "primary"}
                size="sm"
                className="mt-4"
                onClick={toggleStatus}
              >
                {status === "active" ? <ShieldOff className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
                {status === "active" ? "Suspend akun" : "Aktifkan akun"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}


export default function AccountDetailPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Memuat detail akun...</div>}>
      <AccountDetailContent />
    </Suspense>
  );
}
