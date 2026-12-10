"use client";

import { useCallback, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  RefreshCw,
  Wallet,
} from "lucide-react";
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
  Skeleton,
} from "@/components/ui";
import { apiGet } from "@/lib/api/browser";
import { errorMessage } from "@/lib/errors";
import {
  formatCurrency,
  formatDateTime,
  formatNumber,
} from "@/lib/format";
import { useInitialLoad } from "@/lib/use-initial-load";

type Branch = { id: string; name: string };

type CashFlowEntry = {
  direction: "in" | "out";
  kind: "sale" | "expense" | "purchase_order";
  reference: string;
  description: string;
  amount: string;
  occurred_at: string;
};

type CashFlowResponse = {
  planTier: "lite" | "advance";
  period: { from: string | null; to: string | null };
  branchId: string | null;
  totals: {
    cashIn: number;
    expenseOut: number;
    purchaseOrderOut: number;
    cashOut: number;
    balance: number;
    salesCount: number;
  };
  entries: CashFlowEntry[];
};

const KIND_LABEL: Record<CashFlowEntry["kind"], string> = {
  sale: "Penjualan",
  expense: "Biaya",
  purchase_order: "Pembelian",
};

function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function defaultRange() {
  const to = new Date();
  const from = new Date();
  from.setDate(from.getDate() - 29);
  return { from: isoDate(from), to: isoDate(to) };
}

export default function CashFlowPage() {
  const initial = useMemo(() => defaultRange(), []);
  const [fromDate, setFromDate] = useState(initial.from);
  const [toDate, setToDate] = useState(initial.to);
  const [branchId, setBranchId] = useState("");
  const [branches, setBranches] = useState<Branch[]>([]);
  const [data, setData] = useState<CashFlowResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);

    const query = new URLSearchParams();
    if (fromDate) query.set("fromDate", fromDate);
    if (toDate) query.set("toDate", toDate);
    if (branchId) query.set("branchId", branchId);

    const [flowResult, branchResult] = await Promise.allSettled([
      apiGet<CashFlowResponse>(`/reports/cash-flow?${query.toString()}`),
      apiGet<Branch[]>("/branches?limit=100"),
    ]);

    if (flowResult.status === "fulfilled") {
      setData(flowResult.value.data);
    } else {
      setError(
        errorMessage(flowResult.reason, "Arus kas gagal dimuat."),
      );
    }

    if (branchResult.status === "fulfilled") {
      setBranches(
        Array.isArray(branchResult.value.data) ? branchResult.value.data : [],
      );
    }

    setLoading(false);
  }, [branchId, fromDate, toDate]);

  useInitialLoad(load);

  const totals = data?.totals;
  const balance = totals?.balance ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
            Insight
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Arus Kas
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Kas masuk dari penjualan selesai, kas keluar dari biaya tercatat
            {data?.planTier === "advance" ? " dan purchase order" : ""}, serta
            saldo akhir pada rentang tanggal yang dipilih.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => void load()}
          disabled={loading}
        >
          <RefreshCw className="h-4 w-4" /> Muat ulang
        </Button>
      </div>

      <Card>
        <CardContent className="grid gap-3 pt-5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Label htmlFor="cash-flow-from">Dari tanggal</Label>
            <Input
              id="cash-flow-from"
              type="date"
              value={fromDate}
              onChange={(event) => setFromDate(event.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="cash-flow-to">Sampai tanggal</Label>
            <Input
              id="cash-flow-to"
              type="date"
              value={toDate}
              onChange={(event) => setToDate(event.target.value)}
            />
          </div>
          {data?.planTier === "advance" ? (
            <div>
              <Label htmlFor="cash-flow-branch">Cabang</Label>
              <Select
                id="cash-flow-branch"
                value={branchId}
                onChange={(event) => setBranchId(event.target.value)}
              >
                <option value="">Semua cabang</option>
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name}
                  </option>
                ))}
              </Select>
            </div>
          ) : (
            <div className="flex items-end">
              <Badge tone="neutral">Paket LITE · semua cabang</Badge>
            </div>
          )}
          <div className="flex items-end">
            <Button
              className="w-full"
              onClick={() => void load()}
              disabled={loading}
            >
              {loading ? "Memuat..." : "Terapkan"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {error}
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="pt-5">
            <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-slate-500">
              <ArrowDownLeft className="h-4 w-4 text-emerald-600" /> Kas masuk
            </p>
            <p className="mt-1 text-2xl font-bold text-emerald-700">
              {loading && !data ? "..." : formatCurrency(totals?.cashIn)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {formatNumber(totals?.salesCount)} transaksi selesai
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-slate-500">
              <ArrowUpRight className="h-4 w-4 text-rose-600" /> Biaya
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {loading && !data ? "..." : formatCurrency(totals?.expenseOut)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Pengeluaran berstatus posted
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-slate-500">
              <ArrowUpRight className="h-4 w-4 text-slate-500" /> Pembelian
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {loading && !data
                ? "..."
                : data?.planTier === "advance"
                  ? formatCurrency(totals?.purchaseOrderOut)
                  : "—"}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {data?.planTier === "advance"
                ? "Purchase order aktif"
                : "Hanya tersedia di ADVANCE"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-slate-500">
              <Wallet className="h-4 w-4 text-brand-600" /> Saldo akhir
            </p>
            <p
              className={`mt-1 text-2xl font-bold ${
                balance < 0 ? "text-rose-700" : "text-brand-700"
              }`}
            >
              {loading && !data ? "..." : formatCurrency(balance)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Kas masuk − kas keluar
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>Rincian transaksi kas</CardTitle>
            <Badge tone="info">{data?.entries.length ?? 0} baris</Badge>
          </div>
        </CardHeader>
        <CardContent>
          {loading && !data ? (
            <div className="space-y-2">
              {[0, 1, 2, 3, 4].map((key) => (
                <Skeleton key={key} className="h-10 w-full" />
              ))}
            </div>
          ) : !data || data.entries.length === 0 ? (
            <EmptyState
              icon={<Wallet className="h-6 w-6" />}
              title="Belum ada arus kas"
              description="Transaksi penjualan selesai dan biaya posted pada rentang ini akan muncul di sini."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                    <th className="py-2 pr-3">Tanggal</th>
                    <th className="py-2 pr-3">Jenis</th>
                    <th className="py-2 pr-3">Keterangan</th>
                    <th className="py-2 pr-3">Referensi</th>
                    <th className="py-2 text-right">Nominal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.entries.map((entry) => (
                    <tr key={`${entry.kind}-${entry.reference}-${entry.occurred_at}`}>
                      <td className="py-2.5 pr-3 text-slate-600">
                        {formatDateTime(entry.occurred_at)}
                      </td>
                      <td className="py-2.5 pr-3">
                        <Badge
                          tone={entry.direction === "in" ? "success" : "warning"}
                        >
                          {KIND_LABEL[entry.kind]}
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-900">
                        {entry.description}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-xs text-slate-500">
                        {entry.reference}
                      </td>
                      <td
                        className={`py-2.5 text-right font-semibold ${
                          entry.direction === "in"
                            ? "text-emerald-700"
                            : "text-rose-700"
                        }`}
                      >
                        {entry.direction === "in" ? "+" : "−"}
                        {formatCurrency(entry.amount)}
                      </td>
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
