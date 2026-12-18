"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CheckIcon,
  WalletIcon,
} from "@/components/ui";
import { apiGet, apiSend } from "@/lib/api/browser";
import {
  paymentMethodLabel,
  PENDING_ORDER_STORAGE_KEY,
  RECEIPT_STORAGE_KEY,
  type CheckoutReceipt,
  type PendingOrder,
} from "@/lib/checkout";
import { formatCurrency, formatDateTime, formatNumber } from "@/lib/format";
import { getQrisSettings, type QrisSettings } from "@/lib/payment-settings";

type SaleResult = { id?: string; sale_number?: string };

type BranchDetail = {
  id: string;
  name?: string;
  address?: string | null;
  phone?: string | null;
};

type SessionUser = {
  displayName?: string;
  tenantName?: string;
};

type SessionResponse = {
  authenticated?: boolean;
  user?: SessionUser;
};

type PaymentStatus = "pending" | "processing" | "success";

function buildBarcodeBits(value: string): number[] {
  const bits: number[] = [];
  const text = `*${value}*`;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    for (let bit = 6; bit >= 0; bit -= 1) {
      bits.push((code >> bit) & 1);
    }
  }
  return bits;
}

function paymentInstruction(method: string): string {
  switch (method) {
    case "cash":
      return "Terima uang tunai dari pelanggan, lalu konfirmasi setelah uang diterima.";
    case "e_wallet":
      return "Minta pelanggan memindai QRIS usaha. Konfirmasi setelah pembayaran berhasil.";
    case "bank_transfer":
      return "Pastikan dana transfer sudah masuk ke rekening usaha sebelum konfirmasi.";
    case "card":
      return "Pastikan pembayaran kartu berhasil di mesin EDC sebelum konfirmasi.";
    default:
      return "Pastikan pembayaran sudah diterima sebelum konfirmasi.";
  }
}

export default function CheckoutPage() {
  const router = useRouter();
  const [order, setOrder] = useState<PendingOrder | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [status, setStatus] = useState<PaymentStatus>("pending");
  const statusRef = useRef<PaymentStatus>("pending");
  const [error, setError] = useState<string | null>(null);
  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null);
  const [branchDetail, setBranchDetail] = useState<BranchDetail | null>(null);
  const [qris, setQris] = useState<QrisSettings | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQris(getQrisSettings());
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    let active = true;

    fetch("/api/auth/session", { cache: "no-store" })
      .then((response) => response.json() as Promise<SessionResponse>)
      .then((data) => {
        if (active && data.authenticated && data.user) {
          setSessionUser(data.user);
        }
      })
      .catch(() => {
        // Nama kasir akan memakai fallback dari pesanan.
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  // Selected payment order lives in sessionStorage. Reload it whenever the page
  // is shown again so a completed payment is never displayed as a pending one.
  useEffect(() => {
    let active = true;

    function loadPending() {
      return window.setTimeout(() => {
        if (!active || statusRef.current === "processing") return;
        try {
          const raw = window.sessionStorage.getItem(PENDING_ORDER_STORAGE_KEY);
          setOrder(raw ? (JSON.parse(raw) as PendingOrder) : null);
        } catch {
          setOrder(null);
        }
        setStatus("pending");
        setError(null);
        setLoaded(true);
      }, 0);
    }

    let timer = loadPending();
    const reload = () => {
      window.clearTimeout(timer);
      timer = loadPending();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") reload();
    };
    window.addEventListener("pageshow", reload);
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      active = false;
      window.clearTimeout(timer);
      window.removeEventListener("pageshow", reload);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  useEffect(() => {
    if (!order?.branchId) return;
    let active = true;

    apiGet<BranchDetail>(`/branches/${order.branchId}`)
      .then((response) => {
        if (active) setBranchDetail(response.data);
      })
      .catch(() => {
        // Pakai data cabang yang tersimpan di pesanan sebagai fallback.
      });

    return () => {
      active = false;
    };
  }, [order?.branchId]);

  const barcodeBits = useMemo(
    () =>
      order && order.paymentMethod === "e_wallet"
        ? buildBarcodeBits(order.receiptNumber)
        : [],
    [order],
  );

  const isEwallet = order?.paymentMethod === "e_wallet";
  const itemCount = useMemo(
    () => (order ? order.items.reduce((sum, item) => sum + item.qty, 0) : 0),
    [order],
  );

  const statusTone =
    status === "success" ? "success" : status === "processing" ? "info" : "warning";
  const statusText =
    status === "success"
      ? "Pembayaran berhasil"
      : status === "processing"
        ? "Memverifikasi..."
        : "Menunggu pembayaran";

  async function confirmPayment() {
    if (!order || status !== "pending") return;

    setError(null);
    setStatus("processing");

    let result: { data: SaleResult };
    try {
      result = order.saleId
        ? await apiSend<SaleResult>(`/sales/${order.saleId}/complete`, "POST", {
            payments: [
              {
                method: order.paymentMethod,
                amount: String(order.total),
                status: "settled",
              },
            ],
          })
        : await apiSend<SaleResult>("/sales", "POST", {
            branchId: order.branchId,
            receiptNumber: order.receiptNumber,
            status: "completed",
            channel: "in_store",
            lines: order.items.map((item) => ({
              productId: item.productId,
              quantity: item.qty,
              unitPrice: String(item.price),
            })),
            payments: [
              {
                method: order.paymentMethod,
                amount: String(order.total),
                status: "settled",
              },
            ],
          });
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Gagal menyimpan transaksi.",
      );
      setStatus("pending");
      return;
    }

    const receipt: CheckoutReceipt = {
      receiptNumber: order.receiptNumber,
      saleNumber: result.data?.sale_number,
      tenantName: sessionUser?.tenantName || order.tenantName,
      branchName: branchDetail?.name || order.branchName,
      branchAddress: branchDetail?.address || order.branchAddress,
      branchPhone: branchDetail?.phone || order.branchPhone,
      cashierName: sessionUser?.displayName || order.cashierName,
      customerName: order.customerName,
      orderType: order.orderType,
      soldAt: new Date().toISOString(),
      items: order.items.map((item) => ({
        name: item.name,
        price: item.price,
        qty: item.qty,
      })),
      subtotal: order.subtotal,
      discount: 0,
      tax: 0,
      total: order.total,
      paymentMethod: order.paymentMethod,
      cashReceived: order.cashReceived,
      change: order.change,
      payments: [
        { method: order.paymentMethod, amount: order.total },
      ],
      status: "completed",
    };

    try {
      window.sessionStorage.setItem(
        RECEIPT_STORAGE_KEY,
        JSON.stringify(receipt),
      );
      window.sessionStorage.removeItem(PENDING_ORDER_STORAGE_KEY);
    } catch {
      // Transaksi sudah tersimpan di backend; lanjutkan ke halaman sukses.
    }

    setStatus("success");
    router.replace("/checkout/success");
  }

  if (!loaded) {
    return (
      <div className="mx-auto max-w-3xl">
        <Card>
          <CardContent>
            <p className="text-sm text-slate-500">Memuat pesanan...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-xl">
        <Card>
          <CardHeader>
            <CardTitle>Belum ada pesanan aktif</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-slate-600">
              Pesanan akan muncul di sini setelah Anda memilih produk di halaman
              POS dan menekan tombol Bayar.
            </p>
            <ButtonLink href={"/home" as never}>Kembali ke POS</ButtonLink>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
            Checkout
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Pembayaran
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Periksa detail pesanan, lalu konfirmasi setelah pembayaran diterima.
          </p>
        </div>
        <ButtonLink variant="secondary" size="sm" href={"/home" as never}>
          Kembali ke POS
        </ButtonLink>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <Card className="min-w-0">
          <CardHeader className="border-b border-slate-100 bg-slate-50/70">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <CardTitle>Detail pesanan</CardTitle>
                <p className="mt-1 text-xs text-slate-500">
                  {branchDetail?.name || order.branchName} ·{" "}
                  {formatDateTime(order.createdAt)}
                </p>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                  <span>
                    Pelanggan:{" "}
                    <span className="font-medium text-slate-700">
                      {order.customerName?.trim() || "Umum"}
                    </span>
                  </span>
                  <span>
                    Tipe:{" "}
                    <span className="font-medium text-slate-700">
                      {order.orderType || "Dine In"}
                    </span>
                  </span>
                  <span>
                    Kasir:{" "}
                    <span className="font-medium text-slate-700">
                      {sessionUser?.displayName || order.cashierName || "Kasir"}
                    </span>
                  </span>
                </div>
              </div>
              <div className="text-left sm:text-right">
                <p className="text-[11px] uppercase tracking-wide text-slate-400">
                  No. struk
                </p>
                <p className="text-sm font-semibold text-slate-900">
                  {order.receiptNumber}
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>{order.items.length} jenis produk</span>
              <span>{formatNumber(itemCount)} item</span>
            </div>

            <div className="divide-y divide-slate-100">
              {order.items.map((item) => (
                <div
                  key={item.productId}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900">{item.name}</p>
                    <p className="text-xs text-slate-500">
                      {formatNumber(item.qty)} × {formatCurrency(item.price)}
                    </p>
                  </div>
                  <p className="font-semibold text-slate-900">
                    {formatCurrency(item.price * item.qty)}
                  </p>
                </div>
              ))}
            </div>

            <div className="ml-auto max-w-sm space-y-2 border-t border-slate-200 pt-4 text-sm">
              <div className="flex items-center justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatCurrency(order.subtotal)}</span>
              </div>
              <div className="flex items-center justify-between border-t border-slate-200 pt-2">
                <span className="font-medium text-slate-700">Total</span>
                <span className="text-lg font-bold text-brand-700">
                  {formatCurrency(order.total)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4 xl:sticky xl:top-20 xl:self-start">
          <Card className="border-brand-100">
            <CardHeader className="bg-brand-50/60">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <CardTitle>Status pembayaran</CardTitle>
                <Badge tone={statusTone}>{statusText}</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-xl bg-slate-50 px-4 py-3">
                <p className="text-xs text-slate-500">Total tagihan</p>
                <p className="mt-1 text-2xl font-bold text-brand-700">
                  {formatCurrency(order.total)}
                </p>
              </div>

              <div className="space-y-2 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-slate-600">Metode bayar</span>
                  <span className="font-medium text-slate-900">
                    {paymentMethodLabel(order.paymentMethod)}
                  </span>
                </div>
                {order.paymentMethod === "cash" ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="text-slate-600">Uang diterima</span>
                      <span className="font-medium text-slate-900">
                        {formatCurrency(order.cashReceived)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="text-slate-600">Kembalian</span>
                      <span className="font-medium text-emerald-700">
                        {formatCurrency(order.change)}
                      </span>
                    </div>
                  </>
                ) : null}
              </div>

              {isEwallet ? (
                <div className="rounded-2xl border-2 border-brand-200 bg-white p-4 shadow-sm sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                      {qris?.image ? "Scan QRIS untuk bayar" : "Barcode e-wallet"}
                    </p>
                    <Badge tone="info">E-Wallet / QRIS</Badge>
                  </div>
                  {qris?.image ? (
                    <>
                      <p className="mt-2 text-center text-sm text-slate-600">
                        Arahkan kamera HP pembeli ke QR di bawah ini.
                      </p>
                      <div className="mt-4 flex justify-center">
                        <div className="rounded-2xl border-4 border-brand-100 bg-white p-3 shadow-inner sm:p-4">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={qris.image}
                            alt={`QRIS ${qris.merchant || order.receiptNumber}`}
                            className="h-64 w-64 max-w-full object-contain sm:h-72 sm:w-72 md:h-80 md:w-80"
                          />
                        </div>
                      </div>
                      <p className="mt-4 text-center text-lg font-bold text-slate-900">
                        {qris.merchant || "QRIS usaha"}
                      </p>
                      <p className="mt-1 text-center text-xs text-slate-500">
                        Setelah pembeli selesai bayar, tekan tombol konfirmasi di bawah.
                      </p>
                    </>
                  ) : (
                    <>
                      <div
                        className="mt-3 flex h-20 w-full items-stretch overflow-hidden rounded bg-white px-3"
                        role="img"
                        aria-label={`Barcode pembayaran ${order.receiptNumber}`}
                      >
                        {barcodeBits.map((bit, index) => (
                          <span
                            key={index}
                            className={
                              bit ? "flex-1 bg-slate-900" : "flex-1 bg-white"
                            }
                          />
                        ))}
                      </div>
                      <p className="mt-2 text-center font-mono text-[11px] tracking-[0.18em] text-slate-600">
                        {order.receiptNumber}
                      </p>
                      <p className="mt-2 text-center text-xs text-slate-500">
                        QRIS usaha belum diatur. Atur dulu supaya pembeli bisa scan QR yang besar & jelas.
                      </p>
                      <ButtonLink
                        href="/settings"
                        variant="secondary"
                        size="sm"
                        className="mt-3 w-full"
                      >
                        Atur QRIS di Pengaturan
                      </ButtonLink>
                    </>
                  )}
                </div>
              ) : null}

              <div
                className={
                  status === "success"
                    ? "flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
                    : status === "processing"
                      ? "flex items-start gap-3 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-800"
                      : "flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
                }
              >
                {status === "success" ? (
                  <CheckIcon className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <WalletIcon className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <p>
                  {status === "processing"
                    ? "Sedang memverifikasi dan menyimpan transaksi. Jangan tutup halaman ini."
                    : status === "success"
                      ? "Pembayaran berhasil. Transaksi sudah tersimpan."
                      : paymentInstruction(order.paymentMethod)}
                </p>
              </div>

              {error ? (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
                >
                  {error}
                </div>
              ) : null}

              <Button
                type="button"
                className="w-full"
                onClick={() => void confirmPayment()}
                disabled={status !== "pending"}
              >
                {status === "processing"
                  ? "Memverifikasi..."
                  : status === "success"
                    ? "Pembayaran berhasil"
                    : order.paymentMethod === "cash"
                      ? "Konfirmasi uang diterima"
                      : "Konfirmasi pembayaran berhasil"}
              </Button>

              <ButtonLink
                variant="secondary"
                className="w-full"
                href={"/home" as never}
              >
                Ubah pesanan di POS
              </ButtonLink>

              <p className="text-center text-[11px] leading-5 text-slate-500">
                Transaksi baru disimpan dan stok berkurang setelah konfirmasi.
                Kembali ke POS tidak menghapus pesanan ini.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
