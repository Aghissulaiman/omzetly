"use client";

import { useEffect } from "react";
import { X } from "lucide-react";
import { Badge, Button, ErrorState, Skeleton } from "@/components/ui";
import { formatCurrency, formatDecimal, formatReceiptDateTime } from "@/lib/format";
import type { SaleDetailView, SalePaymentView } from "../types";
import { SaleStatusBadge } from "./sales-table";

function paymentTone(
  status: string,
): "success" | "warning" | "danger" | "neutral" {
  if (status === "settled") return "success";
  if (status === "pending") return "warning";
  if (status === "failed") return "danger";
  if (status === "refunded") return "neutral";
  return "neutral";
}

function PaymentRow({ payment }: { payment: SalePaymentView }) {
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 py-2">
      <div className="min-w-0">
        <p className="font-medium text-slate-900">{payment.methodLabel}</p>
        <p className="mt-0.5 text-xs text-slate-500">
          {payment.reference ? `Ref: ${payment.reference}` : payment.statusLabel}
          {payment.paidAt ? ` · ${formatReceiptDateTime(payment.paidAt)}` : ""}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <p className="font-semibold text-slate-900">
          {formatCurrency(payment.amount)}
        </p>
        <Badge tone={paymentTone(payment.status)}>{payment.statusLabel}</Badge>
      </div>
    </li>
  );
}

export function SaleDetailDrawer({
  sale,
  loading,
  error,
  onClose,
  onRetry,
}: {
  sale: SaleDetailView | null;
  loading: boolean;
  error: string | null;
  onClose: () => void;
  onRetry: () => void;
}) {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    document.addEventListener("keydown", handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50">
      <button
        type="button"
        className="absolute inset-0 bg-slate-950/40 backdrop-blur-[1px]"
        onClick={onClose}
        aria-label="Tutup detail transaksi"
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-label="Detail transaksi"
        className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl sm:max-w-lg"
      >
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
              Detail transaksi
            </p>
            <h2 className="mt-1 truncate text-lg font-bold text-slate-900">
              {sale?.receiptNumber ?? "Memuat transaksi..."}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            autoFocus
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {loading ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div key={index} className="space-y-2">
                    <Skeleton className="h-3 w-16" />
                    <Skeleton className="h-4 w-24" />
                  </div>
                ))}
              </div>
              <Skeleton className="h-40 w-full rounded-xl" />
              <Skeleton className="h-24 w-full rounded-xl" />
            </div>
          ) : error ? (
            <ErrorState
              title="Detail transaksi gagal dimuat"
              description={error}
              onRetry={onRetry}
            />
          ) : sale ? (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-x-3 gap-y-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-slate-500">Waktu</p>
                  <p className="mt-0.5 text-sm font-medium text-slate-900">
                    {formatReceiptDateTime(sale.soldAt)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Channel</p>
                  <p className="mt-0.5 text-sm font-medium text-slate-900">
                    {sale.channelLabel}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Status</p>
                  <div className="mt-1">
                    <SaleStatusBadge
                      status={sale.status}
                      label={sale.statusLabel}
                    />
                  </div>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Jumlah item</p>
                  <p className="mt-0.5 text-sm font-medium text-slate-900">
                    {sale.itemCount} jenis
                  </p>
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Rincian item
                </h3>
                <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {sale.lines.length === 0 ? (
                    <li className="px-3 py-4 text-sm text-slate-500">
                      Rincian item tidak tersedia.
                    </li>
                  ) : (
                    sale.lines.map((line) => (
                      <li
                        key={line.id}
                        className="flex flex-wrap items-start justify-between gap-3 px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900">
                            {line.name}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {formatDecimal(line.quantity)} ×{" "}
                            {formatCurrency(line.unitPrice)}
                          </p>
                          {line.discount > 0 || line.tax > 0 ? (
                            <p className="mt-0.5 text-[11px] text-slate-400">
                              {line.discount > 0
                                ? `Diskon ${formatCurrency(line.discount)}`
                                : ""}
                              {line.discount > 0 && line.tax > 0 ? " · " : ""}
                              {line.tax > 0
                                ? `Pajak ${formatCurrency(line.tax)}`
                                : ""}
                            </p>
                          ) : null}
                        </div>
                        <p className="shrink-0 font-semibold text-slate-900">
                          {formatCurrency(line.lineTotal)}
                        </p>
                      </li>
                    ))
                  )}
                </ul>
              </div>

              <div className="rounded-xl bg-slate-50 px-3 py-3">
                <h3 className="text-sm font-semibold text-slate-900">
                  Ringkasan pembayaran
                </h3>
                <dl className="mt-2 space-y-1.5 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <dt className="text-slate-600">Subtotal</dt>
                    <dd className="font-medium text-slate-900">
                      {formatCurrency(sale.subtotal)}
                    </dd>
                  </div>
                  {sale.discount > 0 ? (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <dt className="text-slate-600">Diskon</dt>
                      <dd className="font-medium text-rose-600">
                        −{formatCurrency(sale.discount)}
                      </dd>
                    </div>
                  ) : null}
                  {sale.tax > 0 ? (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <dt className="text-slate-600">Pajak</dt>
                      <dd className="font-medium text-slate-900">
                        {formatCurrency(sale.tax)}
                      </dd>
                    </div>
                  ) : null}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-2">
                    <dt className="font-semibold text-slate-900">Total</dt>
                    <dd className="text-base font-bold text-slate-900">
                      {formatCurrency(sale.total)}
                    </dd>
                  </div>
                </dl>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Pembayaran
                </h3>
                {sale.payments.length === 0 ? (
                  <p className="mt-2 text-sm text-slate-500">
                    Informasi pembayaran tidak tersedia.
                  </p>
                ) : (
                  <ul className="mt-1 divide-y divide-slate-100">
                    {sale.payments.map((payment) => (
                      <PaymentRow key={payment.id} payment={payment} />
                    ))}
                  </ul>
                )}
              </div>

              {sale.notes ? (
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Catatan
                  </h3>
                  <p className="mt-1 whitespace-pre-line text-sm text-slate-600">
                    {sale.notes}
                  </p>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        <footer className="border-t border-slate-200 px-5 py-3">
          <Button variant="secondary" className="w-full" onClick={onClose}>
            Tutup
          </Button>
        </footer>
      </section>
    </div>
  );
}
