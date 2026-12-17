"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Calculator,
  Delete,
  Divide,
  Equal,
  Minus,
  Percent,
  Plus,
  RefreshCw,
  Users,
  X,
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
import { formatCurrency, formatDateTime } from "@/lib/format";

type DraftOrder = {
  id: string;
  receipt_number: string;
  status: string;
  sold_at: string;
  total_amount: string;
  item_count?: number;
  items_summary?: string;
};

type Operator = "+" | "-" | "×" | "÷" | "%";

function applyOperator(left: number, right: number, operator: Operator): number {
  switch (operator) {
    case "+":
      return left + right;
    case "-":
      return left - right;
    case "×":
      return left * right;
    case "÷":
      return right === 0 ? Number.NaN : left / right;
    case "%":
      return right === 0 ? Number.NaN : (left * right) / 100;
    default:
      return right;
  }
}

function formatDisplay(value: string): string {
  if (value === "Error" || value === "") return value;
  const negative = value.startsWith("-");
  const raw = negative ? value.slice(1) : value;
  const [integerPart, decimalPart] = raw.split(".");
  const grouped = (integerPart || "0").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${negative ? "-" : ""}${grouped}${decimalPart !== undefined ? `,${decimalPart}` : ""}`;
}

function parseAmount(value: string): number {
  const numeric = Number(value.replace(/[^\d,-]/g, "").replace(/\./g, "").replace(",", "."));
  return Number.isFinite(numeric) ? numeric : 0;
}

export default function CalculatorPage() {
  const [display, setDisplay] = useState("0");
  const [accumulator, setAccumulator] = useState<number | null>(null);
  const [pendingOperator, setPendingOperator] = useState<Operator | null>(null);
  const [waitingForOperand, setWaitingForOperand] = useState(false);
  const [expression, setExpression] = useState("");
  const [history, setHistory] = useState<Array<{ expression: string; result: string }>>([]);

  const [orders, setOrders] = useState<DraftOrder[]>([]);
  const [selectedOrderId, setSelectedOrderId] = useState("");
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  const [billTotal, setBillTotal] = useState("0");
  const [people, setPeople] = useState("1");
  const [roundTo, setRoundTo] = useState("0");
  const [paidAmount, setPaidAmount] = useState("");

  const loadOrders = useCallback(async () => {
    setLoadingOrders(true);
    setOrdersError(null);
    try {
      const response = await apiGet<DraftOrder[]>(
        "/sales?status=draft&limit=50&sort=sold_at&order=desc",
      );
      setOrders(Array.isArray(response.data) ? response.data : []);
    } catch (cause) {
      setOrdersError(errorMessage(cause, "Gagal memuat pesanan tersimpan."));
    } finally {
      setLoadingOrders(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function loadInitial() {
      try {
        const response = await apiGet<DraftOrder[]>(
          "/sales?status=draft&limit=50&sort=sold_at&order=desc",
        );
        if (!active) return;
        setOrders(Array.isArray(response.data) ? response.data : []);
        setOrdersError(null);
      } catch (cause) {
        if (active) setOrdersError(errorMessage(cause, "Gagal memuat pesanan tersimpan."));
      } finally {
        if (active) setLoadingOrders(false);
      }
    }

    void loadInitial();
    return () => {
      active = false;
    };
  }, []);

  const inputDigit = useCallback(
    (digit: string) => {
      setDisplay((current) => {
        if (waitingForOperand) return digit;
        if (current === "0" || current === "Error") return digit;
        if (digit === "," && current.includes(",")) return current;
        return `${current}${digit}`;
      });
      setWaitingForOperand(false);
    },
    [waitingForOperand],
  );

  const clearAll = useCallback(() => {
    setDisplay("0");
    setAccumulator(null);
    setPendingOperator(null);
    setWaitingForOperand(false);
    setExpression("");
  }, []);

  const backspace = useCallback(() => {
    if (waitingForOperand) return;
    setDisplay((current) => {
      if (current === "Error" || current.length <= 1) return "0";
      return current.slice(0, -1);
    });
  }, [waitingForOperand]);

  const toggleSign = useCallback(() => {
    setDisplay((current) => {
      if (current === "0" || current === "Error") return current;
      return current.startsWith("-") ? current.slice(1) : `-${current}`;
    });
  }, []);

  const chooseOperator = useCallback(
    (operator: Operator) => {
      const currentValue = Number(display.replace(",", "."));
      if (!Number.isFinite(currentValue)) {
        setDisplay("Error");
        return;
      }

      if (accumulator !== null && pendingOperator && !waitingForOperand) {
        const result = applyOperator(accumulator, currentValue, pendingOperator);
        if (!Number.isFinite(result)) {
          setDisplay("Error");
          setAccumulator(null);
          setPendingOperator(null);
          setWaitingForOperand(true);
          return;
        }
        setAccumulator(result);
        setDisplay(String(result).replace(".", ","));
        setExpression(`${result} ${operator}`);
      } else {
        setAccumulator(currentValue);
        setExpression(`${currentValue} ${operator}`);
      }

      setPendingOperator(operator);
      setWaitingForOperand(true);
    },
    [accumulator, display, pendingOperator, waitingForOperand],
  );

  const equals = useCallback(() => {
    const currentValue = Number(display.replace(",", "."));
    if (!pendingOperator || accumulator === null || !Number.isFinite(currentValue)) {
      return;
    }

    const result = applyOperator(accumulator, currentValue, pendingOperator);
    if (!Number.isFinite(result)) {
      setDisplay("Error");
      setExpression("");
      setAccumulator(null);
      setPendingOperator(null);
      setWaitingForOperand(true);
      return;
    }

    const rounded = Math.round(result * 1e10) / 1e10;
    const resultText = String(rounded).replace(".", ",");
    const label = `${accumulator} ${pendingOperator} ${currentValue} =`;
    setHistory((current) => [{ expression: label, result: resultText }, ...current].slice(0, 12));
    setDisplay(resultText);
    setExpression(label);
    setAccumulator(null);
    setPendingOperator(null);
    setWaitingForOperand(true);
  }, [accumulator, display, pendingOperator]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName)) return;

      if (/^[0-9]$/.test(event.key)) {
        inputDigit(event.key);
      } else if (event.key === "," || event.key === ".") {
        inputDigit(",");
      } else if (event.key === "+" || event.key === "-" || event.key === "/" || event.key === "*") {
        const map: Record<string, Operator> = { "+": "+", "-": "-", "/": "÷", "*": "×" };
        chooseOperator(map[event.key]);
      } else if (event.key === "Enter" || event.key === "=") {
        event.preventDefault();
        equals();
      } else if (event.key === "Backspace") {
        backspace();
      } else if (event.key === "Escape") {
        clearAll();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [backspace, chooseOperator, clearAll, equals, inputDigit]);

  const displayValue = useMemo(() => Number(display.replace(",", ".")) || 0, [display]);

  function sendToBill() {
    setBillTotal(String(displayValue));
  }

  function loadOrder(orderId: string) {
    setSelectedOrderId(orderId);
    const order = orders.find((item) => item.id === orderId);
    if (order) setBillTotal(String(Math.round(Number(order.total_amount ?? 0))));
  }

  const total = parseAmount(billTotal);
  const peopleCount = Math.max(1, Math.floor(Number(people) || 1));
  const rounding = Math.max(0, Number(roundTo) || 0);
  const perPersonRaw = total / peopleCount;
  const perPerson = rounding > 0 ? Math.ceil(perPersonRaw / rounding) * rounding : perPersonRaw;
  const roundedTotal = perPerson * peopleCount;
  const paid = parseAmount(paidAmount);
  const change = paid - total;
  const selectedOrder = orders.find((order) => order.id === selectedOrderId) ?? null;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
          Alat bantu
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Kalkulator</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">
          Hitung cepat, bagi tagihan, dan cek kembalian. Tombol kalkulator juga
          bisa dipakai lewat keyboard.
        </p>
      </div>

      <div className="grid gap-4 xl:grid-cols-[0.95fr_1.05fr]">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <Calculator className="h-5 w-5" />
              </span>
              <div>
                <CardTitle>Kalkulator</CardTitle>
                <p className="text-xs text-slate-500">Operasi dasar & persen</p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="rounded-2xl bg-slate-900 px-4 py-4 text-right text-white">
              <p className="min-h-[1.25rem] truncate text-xs text-slate-400">
                {expression || "\u00a0"}
              </p>
              <p className="mt-1 truncate text-3xl font-semibold tabular-nums tracking-tight">
                {formatDisplay(display)}
              </p>
            </div>

            <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
              <CalcButton onClick={clearAll} tone="danger" label="Bersihkan">
                C
              </CalcButton>
              <CalcButton onClick={toggleSign} label="Ubah tanda">
                ±
              </CalcButton>
              <CalcButton onClick={() => chooseOperator("%")} tone="operator" label="Persen">
                <Percent className="h-4 w-4" />
              </CalcButton>
              <CalcButton onClick={() => chooseOperator("÷")} tone="operator" label="Bagi">
                <Divide className="h-4 w-4" />
              </CalcButton>

              {["7", "8", "9"].map((digit) => (
                <CalcButton key={digit} onClick={() => inputDigit(digit)}>
                  {digit}
                </CalcButton>
              ))}
              <CalcButton onClick={() => chooseOperator("×")} tone="operator" label="Kali">
                <X className="h-4 w-4" />
              </CalcButton>

              {["4", "5", "6"].map((digit) => (
                <CalcButton key={digit} onClick={() => inputDigit(digit)}>
                  {digit}
                </CalcButton>
              ))}
              <CalcButton onClick={() => chooseOperator("-")} tone="operator" label="Kurang">
                <Minus className="h-4 w-4" />
              </CalcButton>

              {["1", "2", "3"].map((digit) => (
                <CalcButton key={digit} onClick={() => inputDigit(digit)}>
                  {digit}
                </CalcButton>
              ))}
              <CalcButton onClick={() => chooseOperator("+")} tone="operator" label="Tambah">
                <Plus className="h-4 w-4" />
              </CalcButton>

              <CalcButton onClick={() => inputDigit("0")} className="col-span-2">
                0
              </CalcButton>
              <CalcButton onClick={() => inputDigit(",")}>,</CalcButton>
              <CalcButton onClick={equals} tone="primary" label="Hasil">
                <Equal className="h-4 w-4" />
              </CalcButton>

              <CalcButton onClick={backspace} className="col-span-2" label="Hapus">
                <Delete className="h-4 w-4" />
              </CalcButton>
              <Button
                variant="secondary"
                size="md"
                className="col-span-2"
                onClick={sendToBill}
                disabled={!Number.isFinite(displayValue) || displayValue <= 0}
              >
                Kirim ke tagihan
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                    <Users className="h-5 w-5" />
                  </span>
                  <div>
                    <CardTitle>Bagi tagihan</CardTitle>
                    <p className="text-xs text-slate-500">Total dibagi rata per orang</p>
                  </div>
                </div>
                <Badge tone="info">{peopleCount} orang</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label htmlFor="bill-order">Ambil dari pesanan tersimpan</Label>
                  <button
                    type="button"
                    onClick={() => void loadOrders()}
                    className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:text-brand-800"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Muat ulang
                  </button>
                </div>
                {loadingOrders ? (
                  <Skeleton className="h-11 w-full rounded-xl" />
                ) : orders.length === 0 ? (
                  <div className="rounded-xl bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
                    Tidak ada pesanan draft. Total bisa diisi manual di bawah.
                  </div>
                ) : (
                  <Select
                    id="bill-order"
                    value={selectedOrderId}
                    onChange={(event) => loadOrder(event.target.value)}
                  >
                    <option value="">Pilih pesanan (opsional)</option>
                    {orders.map((order) => (
                      <option key={order.id} value={order.id}>
                        {order.receipt_number} · {formatCurrency(order.total_amount)}
                      </option>
                    ))}
                  </Select>
                )}
                {ordersError ? (
                  <p className="mt-1 text-xs text-rose-600">{ordersError}</p>
                ) : null}
                {selectedOrder ? (
                  <p className="mt-1 text-xs text-slate-500">
                    {selectedOrder.item_count ?? 0} item · {formatDateTime(selectedOrder.sold_at)}
                  </p>
                ) : null}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="bill-total">Total tagihan</Label>
                  <Input
                    id="bill-total"
                    inputMode="numeric"
                    value={billTotal}
                    onChange={(event) => setBillTotal(event.target.value)}
                    placeholder="0"
                  />
                </div>
                <div>
                  <Label htmlFor="bill-people">Jumlah orang</Label>
                  <Input
                    id="bill-people"
                    inputMode="numeric"
                    value={people}
                    onChange={(event) => setPeople(event.target.value)}
                    placeholder="1"
                  />
                </div>
                <div>
                  <Label htmlFor="bill-round">Bulatkan per orang</Label>
                  <Select
                    id="bill-round"
                    value={roundTo}
                    onChange={(event) => setRoundTo(event.target.value)}
                  >
                    <option value="0">Tanpa pembulatan</option>
                    <option value="100">Ke atas Rp100</option>
                    <option value="500">Ke atas Rp500</option>
                    <option value="1000">Ke atas Rp1.000</option>
                    <option value="5000">Ke atas Rp5.000</option>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="bill-paid">Uang diterima</Label>
                  <Input
                    id="bill-paid"
                    inputMode="numeric"
                    value={paidAmount}
                    onChange={(event) => setPaidAmount(event.target.value)}
                    placeholder="0"
                  />
                </div>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
                  <p className="text-xs text-slate-500">Dibayar per orang</p>
                  <p className="mt-0.5 text-lg font-semibold tabular-nums text-slate-900">
                    {formatCurrency(perPerson)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
                  <p className="text-xs text-slate-500">Total setelah pembulatan</p>
                  <p className="mt-0.5 text-lg font-semibold tabular-nums text-slate-900">
                    {formatCurrency(roundedTotal)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 px-3 py-2.5">
                  <p className="text-xs text-slate-500">Kembalian</p>
                  <p
                    className={`mt-0.5 text-lg font-semibold tabular-nums ${
                      change < 0 ? "text-rose-600" : "text-emerald-600"
                    }`}
                  >
                    {formatCurrency(Math.abs(change))}
                    <span className="ml-1 text-xs font-normal text-slate-500">
                      {change < 0 ? "(kurang)" : ""}
                    </span>
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 px-3 py-2.5">
                  <p className="text-xs text-slate-500">Selisih pembulatan</p>
                  <p className="mt-0.5 text-lg font-semibold tabular-nums text-slate-900">
                    {formatCurrency(roundedTotal - total)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <CardTitle>Riwayat hitung</CardTitle>
                {history.length > 0 ? (
                  <Button variant="ghost" size="sm" onClick={() => setHistory([])}>
                    Hapus
                  </Button>
                ) : null}
              </div>
            </CardHeader>
            <CardContent>
              {history.length === 0 ? (
                <EmptyState
                  title="Belum ada hitungan"
                  description="Hasil perhitungan akan muncul di sini selama halaman terbuka."
                />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {history.map((entry, index) => (
                    <li
                      key={`${entry.expression}-${index}`}
                      className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm"
                    >
                      <span className="truncate text-slate-500">{entry.expression}</span>
                      <span className="shrink-0 font-semibold tabular-nums text-slate-900">
                        {formatDisplay(entry.result)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function CalcButton({
  children,
  onClick,
  tone = "default",
  className,
  label,
}: {
  children: React.ReactNode;
  onClick: () => void;
  tone?: "default" | "operator" | "primary" | "danger";
  className?: string;
  label?: string;
}) {
  const tones: Record<string, string> = {
    default: "bg-white text-slate-900 border border-slate-200 hover:bg-slate-50",
    operator: "bg-brand-50 text-brand-700 border border-brand-100 hover:bg-brand-100",
    primary: "bg-brand-600 text-white shadow-sm hover:bg-brand-700",
    danger: "bg-rose-50 text-rose-600 border border-rose-100 hover:bg-rose-100",
  };

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`flex h-12 items-center justify-center rounded-xl text-lg font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ${tones[tone]} ${className ?? ""}`}
    >
      {children}
    </button>
  );
}
