"use client";

import { useMemo, useState } from "react";
import { CreditCard, Plus, ReceiptText, TicketPercent } from "lucide-react";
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
import { formatCurrency, formatDate, formatNumber } from "@/lib/format";

type Invoice = {
  id: string;
  tenant: string;
  plan: string;
  amount: number;
  status: "paid" | "pending" | "overdue";
  issuedAt: string;
};

type Promo = {
  code: string;
  discount: string;
  quota: number;
  used: number;
  status: "active" | "expired";
};

const invoices: Invoice[] = [
  { id: "INV-2026-0512", tenant: "Kopi Senja", plan: "Pro", amount: 199000, status: "paid", issuedAt: "2026-05-01" },
  { id: "INV-2026-0511", tenant: "Laundry Cepat", plan: "Pro", amount: 199000, status: "pending", issuedAt: "2026-05-01" },
  { id: "INV-2026-0510", tenant: "Warung Bu Sari", plan: "Basic", amount: 99000, status: "paid", issuedAt: "2026-05-01" },
  { id: "INV-2026-0509", tenant: "Toko Berkah", plan: "Basic", amount: 99000, status: "paid", issuedAt: "2026-05-01" },
  { id: "INV-2026-0508", tenant: "Snack Corner", plan: "Basic", amount: 99000, status: "overdue", issuedAt: "2026-04-01" },
];

const seedPromos: Promo[] = [
  { code: "OMZETLYPRO", discount: "20%", quota: 100, used: 42, status: "active" },
  { code: "HEMAT50", discount: "50% (1 bulan)", quota: 50, used: 50, status: "expired" },
];

const plans = [
  { name: "Free", price: 0, desc: "Untuk mulai mencoba", features: ["1 cabang", "1 user", "Laporan dasar"] },
  { name: "Basic", price: 99000, desc: "Untuk usaha kecil", features: ["2 cabang", "3 user", "Laporan lengkap", "Dukungan email"] },
  { name: "Pro", price: 199000, desc: "Untuk usaha berkembang", features: ["Cabang tak terbatas", "User tak terbatas", "Analitik lanjutan", "Prioritas dukungan"] },
];

function invoiceBadge(status: Invoice["status"]) {
  if (status === "paid") return <Badge tone="success">Lunas</Badge>;
  if (status === "pending") return <Badge tone="warning">Pending</Badge>;
  return <Badge tone="danger">Terlambat</Badge>;
}

export default function BillingPage() {
  const [promos, setPromos] = useState<Promo[]>(seedPromos);
  const [code, setCode] = useState("");
  const [discount, setDiscount] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const revenue = useMemo(() => invoices.filter((i) => i.status === "paid").reduce((s, i) => s + i.amount, 0), []);
  const pending = useMemo(() => invoices.filter((i) => i.status !== "paid").reduce((s, i) => s + i.amount, 0), []);

  function addPromo(e: React.FormEvent) {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    const d = discount.trim();
    if (!c || !d) return;
    setPromos((prev) => [{ code: c, discount: d, quota: 100, used: 0, status: "active" }, ...prev]);
    setCode("");
    setDiscount("");
    setNotice(`Kode promo ${c} ditambahkan.`);
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
          Langganan & Keuangan
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Paket & invoice</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">
          Pantau pendapatan langganan, kelola paket, invoice, dan kode promo.
        </p>
      </div>

      {notice ? (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Pendapatan (bulan ini)</p>
            <p className="mt-1 text-2xl font-bold text-brand-700">{formatCurrency(revenue)}</p>
            <p className="mt-1 text-xs text-slate-500">Dari invoice lunas</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Menunggu pembayaran</p>
            <p className="mt-1 text-2xl font-bold text-amber-700">{formatCurrency(pending)}</p>
            <p className="mt-1 text-xs text-slate-500">Pending + terlambat</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Langganan aktif</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{formatNumber(312)}</p>
            <p className="mt-1 text-xs text-emerald-600">+8 minggu ini</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Churn rate</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">2,4%</p>
            <p className="mt-1 text-xs text-slate-500">30 hari terakhir</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ReceiptText className="h-4 w-4 text-slate-500" />
                <CardTitle>Invoice terbaru</CardTitle>
              </div>
              <Badge tone="neutral">{invoices.length} invoice</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                    <th className="py-2 pr-3">Invoice</th>
                    <th className="py-2 pr-3">Tenant</th>
                    <th className="py-2 pr-3">Paket</th>
                    <th className="py-2 pr-3 text-right">Jumlah</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">Tanggal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoices.map((inv) => (
                    <tr key={inv.id}>
                      <td className="py-2.5 pr-3 font-medium text-slate-900">{inv.id}</td>
                      <td className="py-2.5 pr-3 text-slate-600">{inv.tenant}</td>
                      <td className="py-2.5 pr-3"><Badge tone="neutral">{inv.plan}</Badge></td>
                      <td className="py-2.5 pr-3 text-right font-medium">{formatCurrency(inv.amount)}</td>
                      <td className="py-2.5 pr-3">{invoiceBadge(inv.status)}</td>
                      <td className="py-2.5 text-right text-slate-500">{formatDate(inv.issuedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <TicketPercent className="h-4 w-4 text-slate-500" />
                <CardTitle>Kode promo</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={addPromo} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                <div className="space-y-2">
                  <Label htmlFor="promo-code">Kode</Label>
                  <Input id="promo-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="mis. PROMO20" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="promo-discount">Diskon</Label>
                  <Input id="promo-discount" value={discount} onChange={(e) => setDiscount(e.target.value)} placeholder="mis. 20%" />
                </div>
                <Button type="submit" size="sm" disabled={!code.trim() || !discount.trim()}>
                  <Plus className="h-4 w-4" /> Tambah promo
                </Button>
              </form>
              <div className="space-y-2">
                {promos.map((promo) => (
                  <div key={promo.code} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{promo.code}</p>
                      <p className="text-xs text-slate-500">{promo.discount} · {promo.used}/{promo.quota} terpakai</p>
                    </div>
                    <Badge tone={promo.status === "active" ? "success" : "neutral"}>
                      {promo.status === "active" ? "Aktif" : "Expired"}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-slate-500" />
            <CardTitle>Manajemen paket</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            {plans.map((plan) => (
              <div key={plan.name} className="rounded-2xl border border-slate-200 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-base font-semibold text-slate-900">{plan.name}</p>
                    <p className="mt-1 text-sm text-slate-500">{plan.desc}</p>
                  </div>
                  {plan.name === "Pro" ? <Badge tone="info">Populer</Badge> : null}
                </div>
                <p className="mt-4 text-2xl font-bold text-slate-900">
                  {plan.price === 0 ? "Gratis" : formatCurrency(plan.price)}
                  {plan.price > 0 ? <span className="text-sm font-normal text-slate-500">/bulan</span> : null}
                </p>
                <ul className="mt-4 space-y-2 text-sm text-slate-600">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
