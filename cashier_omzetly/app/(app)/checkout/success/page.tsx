"use client";

import { useEffect, useState } from "react";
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
} from "@/components/ui";
import { ThermalReceipt } from "@/components/receipt/thermal-receipt";
import {
  paymentMethodLabel,
  RECEIPT_STORAGE_KEY,
  type CheckoutReceipt,
} from "@/lib/checkout";
import { formatCurrency } from "@/lib/format";

export default function CheckoutSuccessPage() {
  const router = useRouter();
  const [receipt, setReceipt] = useState<CheckoutReceipt | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [autoReturn, setAutoReturn] = useState(true);
  const [secondsLeft, setSecondsLeft] = useState(8);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const raw = window.sessionStorage.getItem(RECEIPT_STORAGE_KEY);
        if (raw) setReceipt(JSON.parse(raw) as CheckoutReceipt);
      } catch {
        setReceipt(null);
      } finally {
        setLoaded(true);
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!receipt || !autoReturn) return;
    if (secondsLeft <= 0) {
      goToPos();
      return;
    }

    const timer = window.setTimeout(() => {
      setSecondsLeft((current) => current - 1);
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [autoReturn, receipt, router, secondsLeft]);

  function handlePrint() {
    setAutoReturn(false);
    window.print();
  }

  function goToPos() {
    try {
      sessionStorage.setItem("omzetly:pos-refresh", String(Date.now()));
    } catch {}
    router.push("/home");
  }

  if (!loaded) {
    return (
      <div className="mx-auto max-w-3xl">
        <Card>
          <CardContent>
            <p className="text-sm text-slate-500">Memuat struk...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!receipt) {
    return (
      <div className="mx-auto max-w-xl">
        <Card>
          <CardHeader>
            <CardTitle>Belum ada transaksi</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-slate-600">
              Struk hanya tersedia setelah transaksi dikonfirmasi. Mulai
              transaksi baru dari halaman POS.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={goToPos}>Kembali ke POS</Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="print:hidden flex flex-col gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 ring-4 ring-emerald-50">
            <CheckIcon className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              Pembayaran berhasil
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Transaksi {receipt.receiptNumber} sudah tersimpan.
            </p>
          </div>
        </div>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <Badge tone="success">Selesai</Badge>
          {autoReturn ? (
            <div className="text-left sm:text-right">
              <p className="text-[11px] text-slate-500">
                Kembali ke POS dalam {secondsLeft} detik.
              </p>
              <button
                type="button"
                className="text-[11px] font-semibold text-brand-700 hover:underline"
                onClick={() => setAutoReturn(false)}
              >
                Batalkan otomatis
              </button>
            </div>
          ) : (
            <p className="text-[11px] text-slate-500">
              Kembali ke POS secara manual.
            </p>
          )}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-start">
        <div className="print:hidden space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Siap dicetak</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-slate-50 px-4 py-3">
                  <p className="text-xs text-slate-500">Total dibayar</p>
                  <p className="mt-1 text-xl font-bold text-brand-700">
                    {formatCurrency(receipt.total)}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 px-4 py-3">
                  <p className="text-xs text-slate-500">Metode bayar</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">
                    {paymentMethodLabel(receipt.paymentMethod)}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-brand-100 bg-brand-50/60 px-4 py-3 text-sm text-brand-900">
                <p className="font-semibold">
                  Struk thermal 58 mm siap dicetak
                </p>
                <p className="mt-1 text-xs leading-5 text-brand-800">
                  Hanya area struk yang akan dicetak. Di dialog cetak, pilih
                  printer thermal, atur margin ke <strong>None</strong>, skala{" "}
                  <strong>100%</strong>, dan matikan header/footer browser.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button type="button" onClick={handlePrint}>
                  Cetak struk thermal
                </Button>
                <Button type="button" variant="secondary" onClick={goToPos}>
                  Kembali ke POS
                </Button>
                <ButtonLink variant="ghost" href={"/sales" as never}>
                  Riwayat penjualan
                </ButtonLink>
              </div>

              <p className="text-[11px] leading-5 text-slate-500">
                Cetak ulang dapat dilakukan dengan membuka kembali halaman ini
                selama struk terakhir masih tersimpan di sesi browser.
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-col items-center gap-2">
          <p className="receipt-screen-only text-center text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
            Pratinjau struk · 58 mm
          </p>
          <ThermalReceipt receipt={receipt} />
        </div>
      </div>
    </div>
  );
}
