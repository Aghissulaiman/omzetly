"use client";

import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { receiptPaymentLabel, type CheckoutReceipt } from "@/lib/checkout";
import {
  formatDecimal,
  formatReceiptCurrency,
  formatReceiptDateTime,
  initials,
} from "@/lib/format";

const emptySubscribe = () => () => {};

function useIsClient() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

function DashedDivider() {
  return (
    <div
      aria-hidden="true"
      className="my-2 border-t border-dashed border-current opacity-60"
    />
  );
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[70px_1fr] gap-x-1">
      <span>{label}</span>
      <span className="break-words">: {value}</span>
    </div>
  );
}

function AmountRow({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div
      className={
        strong
          ? "flex items-baseline justify-between gap-2 text-[11px] font-bold"
          : "flex items-baseline justify-between gap-2"
      }
    >
      <span className="min-w-0 break-words">{label}</span>
      <span className="shrink-0 tabular-nums">{value}</span>
    </div>
  );
}

function ReceiptPaper({
  receipt,
  className = "",
}: {
  receipt: CheckoutReceipt;
  className?: string;
}) {
  const brandName =
    receipt.tenantName?.trim() || receipt.branchName?.trim() || "Omzetly";
  const branchName = receipt.branchName?.trim();
  const showBranchName = Boolean(branchName && branchName !== brandName);
  const address = receipt.branchAddress?.trim();
  const customerName = receipt.customerName?.trim() || "Umum";
  const cashierName = receipt.cashierName?.trim() || "Kasir";
  const orderType = receipt.orderType?.trim() || "Dine In";
  const whatsapp =
    receipt.contacts?.whatsapp?.trim() || receipt.branchPhone?.trim() || "";
  const instagram = receipt.contacts?.instagram?.trim() || "";
  const website = receipt.contacts?.website?.trim() || "";
  const hasContact = Boolean(whatsapp || instagram || website);
  const payments = receipt.payments?.length
    ? receipt.payments
    : [{ method: receipt.paymentMethod, amount: receipt.total }];
  const showCashDetail =
    receipt.paymentMethod === "cash" &&
    (receipt.change > 0 || receipt.cashReceived !== receipt.total);

  return (
    <div
      className={`receipt-print-area w-[240px] bg-white px-4 py-5 font-mono text-[10px] leading-[1.5] text-slate-900 shadow-sm ring-1 ring-slate-200 ${className}`}
    >
      <div className="text-center">
        <div
          aria-hidden="true"
          className="mx-auto flex h-9 w-9 items-center justify-center rounded-full border border-current text-[11px] font-bold tracking-[0.08em]"
        >
          {initials(brandName) || "O"}
        </div>
        <p className="mt-1.5 text-[13px] font-bold uppercase leading-tight tracking-[0.08em]">
          {brandName}
        </p>
        {showBranchName ? (
          <p className="text-[10px] font-semibold">{branchName}</p>
        ) : null}
        {address ? (
          <p className="mt-1 whitespace-pre-line text-[9px] leading-snug">
            {address}
          </p>
        ) : null}
        <p className="mt-1.5 text-[10px] font-semibold">
          No. {receipt.receiptNumber}
        </p>
      </div>

      <DashedDivider />

      <div className="space-y-0.5">
        <MetaRow label="Pelanggan" value={customerName} />
        <MetaRow
          label="Transaksi"
          value={formatReceiptDateTime(receipt.soldAt)}
        />
        <MetaRow label="Karyawan" value={cashierName} />
      </div>

      <DashedDivider />

      <p className="text-center text-[11px] font-bold uppercase tracking-[0.14em]">
        {orderType}
      </p>

      <DashedDivider />

      <div className="space-y-2">
        {receipt.items.length ? (
          receipt.items.map((item, index) => (
            <div key={`${item.name}-${index}`}>
              <p className="break-words text-[10px] font-semibold leading-snug">
                {item.name}
              </p>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="min-w-0 break-words">
                  {formatDecimal(item.qty)} x{" "}
                  {formatReceiptCurrency(item.price)}
                </span>
                <span className="shrink-0 font-semibold tabular-nums">
                  {formatReceiptCurrency(item.price * item.qty)}
                </span>
              </div>
            </div>
          ))
        ) : (
          <p className="text-center">Tidak ada item.</p>
        )}
      </div>

      <DashedDivider />

      <div className="space-y-0.5">
        <AmountRow
          label="Subtotal"
          value={formatReceiptCurrency(receipt.subtotal)}
        />
        {receipt.discount > 0 ? (
          <AmountRow
            label="Diskon"
            value={`-${formatReceiptCurrency(receipt.discount)}`}
          />
        ) : null}
        {receipt.tax > 0 ? (
          <AmountRow label="Pajak" value={formatReceiptCurrency(receipt.tax)} />
        ) : null}
      </div>

      <DashedDivider />

      <AmountRow
        label="Grand Total"
        value={formatReceiptCurrency(receipt.total)}
        strong
      />

      <div className="mt-1 space-y-0.5">
        {payments.map((payment, index) => (
          <AmountRow
            key={`${payment.method}-${index}`}
            label={receiptPaymentLabel(payment.method)}
            value={formatReceiptCurrency(payment.amount)}
          />
        ))}

        {showCashDetail ? (
          <>
            <AmountRow
              label="Diterima"
              value={formatReceiptCurrency(receipt.cashReceived)}
            />
            <AmountRow
              label="Kembalian"
              value={formatReceiptCurrency(receipt.change)}
            />
          </>
        ) : null}
      </div>

      <DashedDivider />

      <div className="text-center leading-snug">
        <p className="text-[10px] font-semibold">
          Terima kasih telah berkunjung!
        </p>
        <p className="text-[9px]">Semoga hari Anda menyenangkan.</p>
      </div>

      <DashedDivider />

      {hasContact ? (
        <div className="space-y-0.5 text-[9px]">
          {whatsapp ? <MetaRow label="Whatsapp" value={whatsapp} /> : null}
          {instagram ? <MetaRow label="Instagram" value={instagram} /> : null}
          {website ? <MetaRow label="Website" value={website} /> : null}
        </div>
      ) : (
        <p className="text-center text-[9px] leading-snug">
          Hubungi cabang untuk informasi lebih lanjut.
        </p>
      )}

      <p className="mt-2 text-center text-[8px] uppercase tracking-[0.12em] opacity-70">
        Powered by Omzetly
      </p>
    </div>
  );
}

export function ThermalReceipt({
  receipt,
  className = "",
}: {
  receipt: CheckoutReceipt;
  className?: string;
}) {
  const isClient = useIsClient();

  return (
    <>
      <div className="receipt-screen-preview">
        <ReceiptPaper receipt={receipt} className={className} />
      </div>
      {isClient
        ? createPortal(
            <div className="receipt-print-root">
              <ReceiptPaper receipt={receipt} />
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
