"use client";

import { useCallback, useMemo, useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useRouter } from "next/navigation";
import { ClipboardList, RefreshCw } from "lucide-react";
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Skeleton,
} from "@/components/ui";
import { apiGet, apiSend } from "@/lib/api/browser";
import { PENDING_ORDER_STORAGE_KEY, type PendingOrder } from "@/lib/checkout";
import { errorMessage } from "@/lib/errors";
import { useInitialLoad } from "@/lib/use-initial-load";
import { formatCurrency, formatDateTime, formatNumber } from "@/lib/format";

type SaleRow = {
  id: string;
  receipt_number: string;
  branch_id: string;
  status: string;
  sold_at: string;
  total_amount: string;
  notes?: string | null;
  items_summary?: string;
  item_count?: number;
  created_at: string;
};

type SaleDetail = {
  id: string;
  receipt_number: string;
  branch_id: string;
  status: string;
  sold_at: string;
  subtotal: string;
  total_amount: string;
  notes?: string | null;
  lines: Array<{
    product_id: string;
    product_name_snapshot: string;
    quantity: string;
    unit_price: string;
  }>;
};

type Branch = {
  id: string;
  name: string;
  address?: string | null;
  phone?: string | null;
};

type SessionResponse = {
  authenticated?: boolean;
  user?: { displayName?: string; tenantName?: string };
};

function parseNotes(notes?: string | null) {
  const text = (notes ?? "").trim();
  if (!text) return { customerName: "", orderType: "Dine In" };
  const parts = text.split("·").map((part) => part.trim());
  const orderType = parts.find((part) => /dine in|take away/i.test(part)) ?? "Dine In";
  const customerName = parts.find((part) => part && part !== orderType) ?? "";
  return { customerName, orderType };
}

export default function OrdersPage() {
  const router = useRouter();
  const [items, setItems] = useState<SaleRow[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [sessionUser, setSessionUser] = useState<{ displayName?: string; tenantName?: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<SaleRow | null>(null);

  const branchMap = useMemo(
    () => new Map(branches.map((branch) => [branch.id, branch])),
    [branches],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [salesResult, branchesResult, sessionResult] = await Promise.allSettled([
      apiGet<SaleRow[]>("/sales?status=draft&limit=100&sort=sold_at&order=desc"),
      apiGet<Branch[]>("/branches?limit=100"),
      fetch("/api/auth/session", { cache: "no-store" }).then(
        (response) => response.json() as Promise<SessionResponse>,
      ),
    ]);

    if (salesResult.status === "fulfilled") {
      setItems(Array.isArray(salesResult.value.data) ? salesResult.value.data : []);
    } else {
      setError(errorMessage(salesResult.reason, "Gagal memuat pesanan."));
    }
    if (branchesResult.status === "fulfilled") {
      setBranches(Array.isArray(branchesResult.value.data) ? branchesResult.value.data : []);
    }
    if (sessionResult.status === "fulfilled" && sessionResult.value.authenticated) {
      setSessionUser(sessionResult.value.user ?? null);
    }
    setLoading(false);
  }, []);

  useInitialLoad(load);

  async function payOrder(id: string) {
    setBusyId(id);
    setError(null);
    try {
      const response = await apiGet<SaleDetail>(`/sales/${id}`);
      const sale = response.data;
      const branch = branchMap.get(sale.branch_id);
      const { customerName, orderType } = parseNotes(sale.notes);
      const items = (sale.lines ?? []).map((line) => ({
        productId: line.product_id,
        name: line.product_name_snapshot,
        price: Number(line.unit_price),
        qty: Number(line.quantity),
      }));
      const total = Number(sale.total_amount);
      const order: PendingOrder = {
        saleId: sale.id,
        branchId: sale.branch_id,
        branchName: branch?.name ?? "Cabang",
        branchAddress: branch?.address ?? undefined,
        branchPhone: branch?.phone ?? undefined,
        tenantName: sessionUser?.tenantName,
        cashierName: sessionUser?.displayName,
        customerName: customerName || undefined,
        orderType,
        receiptNumber: sale.receipt_number,
        items,
        subtotal: Number(sale.subtotal),
        total,
        paymentMethod: "cash",
        cashReceived: total,
        change: 0,
        createdAt: sale.sold_at,
      };
      window.sessionStorage.setItem(PENDING_ORDER_STORAGE_KEY, JSON.stringify(order));
      router.push("/checkout");
    } catch (cause) {
      setError(errorMessage(cause, "Gagal membuka pesanan."));
      setBusyId(null);
    }
  }

  function requestCancelOrder(sale: SaleRow) {
    setError(null);
    setCancelTarget(sale);
  }

  async function confirmCancelOrder() {
    if (!cancelTarget) return;
    const id = cancelTarget.id;
    setBusyId(id);
    setError(null);
    try {
      await apiSend(`/sales/${id}/cancel`, "POST");
      setCancelTarget(null);
      await load();
    } catch (cause) {
      setError(errorMessage(cause, "Gagal membatalkan pesanan."));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
            Antrian
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Pesanan</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Pesanan yang disimpan dari kasir muncul di sini. Lanjutkan pembayaran
            atau batalkan pesanan yang tidak jadi.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => void load()} disabled={loading}>
            <RefreshCw className="h-4 w-4" /> Muat ulang
          </Button>
          <ButtonLink href="/home" size="sm">Kasir</ButtonLink>
        </div>
      </div>

      {error ? (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} className="h-24 w-full rounded-2xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-6 w-6" />}
          title="Belum ada pesanan tersimpan"
          description="Di halaman Kasir, isi keranjang lalu tekan Simpan pesanan untuk membuat antrian."
          action={<ButtonLink href="/home" size="sm">Buka Kasir</ButtonLink>}
        />
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {items.map((sale) => {
            const branch = branchMap.get(sale.branch_id);
            const { customerName, orderType } = parseNotes(sale.notes);
            const busy = busyId === sale.id;
            return (
              <Card key={sale.id}>
                <CardHeader className="space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <CardTitle className="text-base">{sale.receipt_number}</CardTitle>
                      <p className="mt-1 text-xs text-slate-500">
                        {formatDateTime(sale.sold_at)} · {branch?.name ?? "Cabang"}
                      </p>
                    </div>
                    <Badge tone="warning">Menunggu bayar</Badge>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs text-slate-600">
                    <span className="rounded-full bg-slate-100 px-2.5 py-1">
                      {orderType}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1">
                      {customerName || "Pelanggan umum"}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1">
                      {formatNumber(sale.item_count ?? 0)} item
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm text-slate-700">{sale.items_summary || "—"}</p>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-slate-500">Total</span>
                    <span className="text-lg font-bold text-brand-700">
                      {formatCurrency(sale.total_amount)}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      className="flex-1"
                      onClick={() => void payOrder(sale.id)}
                      disabled={busy}
                    >
                      {busy ? "Memproses..." : "Bayar"}
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => requestCancelOrder(sale)}
                      disabled={busy}
                    >
                      Batalkan
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Batalkan pesanan?"
        description={
          cancelTarget
            ? `Pesanan ${cancelTarget.receipt_number || cancelTarget.id} akan dipindahkan ke status dibatalkan.`
            : ""
        }
        confirmLabel="Ya, batalkan"
        loading={Boolean(cancelTarget && busyId === cancelTarget.id)}
        onConfirm={() => void confirmCancelOrder()}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
