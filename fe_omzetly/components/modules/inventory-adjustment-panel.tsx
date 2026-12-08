"use client";

import { useCallback, useMemo, useRef, useState, type FormEvent } from "react";
import { Button, Card, CardContent } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatCurrency, formatDecimal } from "@/lib/format";
import { relationOptions } from "@/lib/modules/dummy-data";
import { valueAt } from "@/lib/modules/display";
import {
  applyValuesToRow,
  defaultValues,
  validateFields,
  type FormErrors,
  type FormValues,
} from "@/lib/modules/form-utils";
import type { ResourceConfig } from "@/lib/modules/types";
import { ModuleHeader } from "./module-header";
import { ModuleToast, type ModuleToastState } from "./module-toast";
import { ResourceDetail } from "./resource-detail";
import { ResourceDrawer } from "./resource-drawer";
import { ResourceForm } from "./resource-form";
import { ResourceTable, type Row } from "./resource-table";

function StatCard({
  label,
  value,
  hint,
  tone = "neutral",
}: {
  label: string;
  value: string;
  hint: string;
  tone?: "neutral" | "in" | "out" | "value";
}) {
  const tones = {
    neutral: "border-slate-200 bg-white",
    in: "border-emerald-100 bg-emerald-50/60",
    out: "border-rose-100 bg-rose-50/60",
    value: "border-brand-100 bg-brand-50/60",
  } as const;

  const valueTones = {
    neutral: "text-slate-900",
    in: "text-emerald-700",
    out: "text-rose-700",
    value: "text-brand-800",
  } as const;

  return (
    <div className={cn("rounded-2xl border p-4", tones[tone])}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
        {label}
      </p>
      <p className={cn("mt-1.5 text-2xl font-bold tabular-nums", valueTones[tone])}>
        {value}
      </p>
      <p className="mt-1 text-xs text-slate-500">{hint}</p>
    </div>
  );
}

/**
 * Panel khusus untuk resource `inventory-adjustments`.
 *
 * Backend hanya menyediakan POST untuk penyesuaian stok, sehingga modul ini
 * memakai form + riwayat lokal. Semua aksi hanya mengubah state React.
 */
export function InventoryAdjustmentPanel({
  config,
  initialRows,
}: {
  config: ResourceConfig;
  initialRows: Row[];
}) {
  const [rows, setRows] = useState<Row[]>(initialRows);
  const [values, setValues] = useState<FormValues>(() => defaultValues(config.fields));
  const [errors, setErrors] = useState<FormErrors>({});
  const [toast, setToast] = useState<ModuleToastState>(null);
  const [detailRow, setDetailRow] = useState<Row | null>(null);
  const sequence = useRef(0);

  const closeToast = useCallback(() => setToast(null), []);
  const closeDetail = useCallback(() => setDetailRow(null), []);

  const stats = useMemo(() => {
    let incoming = 0;
    let outgoing = 0;
    let value = 0;

    for (const row of rows) {
      const quantity = Number(valueAt(row, "quantity") ?? 0);
      const unitCost = Number(
        valueAt(row, "unit_cost") ?? valueAt(row, "unitCost") ?? 0,
      );
      if (Number.isFinite(quantity)) {
        if (quantity >= 0) incoming += quantity;
        else outgoing += Math.abs(quantity);
        value += Math.abs(quantity) * (Number.isFinite(unitCost) ? unitCost : 0);
      }
    }

    return { total: rows.length, incoming, outgoing, value };
  }, [rows]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextErrors = validateFields(config.fields, values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setToast({
        tone: "warning",
        message: "Lengkapi field wajib sebelum menyimpan penyesuaian stok.",
      });
      return;
    }

    const row = applyValuesToRow(config.fields, values);
    const movementType = String(
      row.movement_type ?? row.movementType ?? "adjustment_in",
    );
    let quantity = Number(row.quantity ?? 0);
    if (!Number.isFinite(quantity)) quantity = 0;

    // Normalisasi arah stok berdasarkan jenis penyesuaian.
    if (movementType === "adjustment_out" || movementType === "transfer_out") {
      quantity = -Math.abs(quantity);
    } else if (movementType === "adjustment_in" || movementType === "transfer_in") {
      quantity = Math.abs(quantity);
    }
    row.quantity = quantity;
    row.quantity_delta = quantity;

    if (row.occurred_at) {
      const parsed = new Date(String(row.occurred_at));
      if (!Number.isNaN(parsed.getTime())) {
        row.occurred_at = parsed.toISOString();
      }
    }

    sequence.current += 1;
    row.id = `adj-dummy-${sequence.current}`;

    setRows((current) => [row, ...current]);
    setValues(defaultValues(config.fields));
    setErrors({});
    setToast({
      tone: "success",
      message: `Penyesuaian stok ${formatDecimal(quantity)} tersimpan di state lokal (dummy).`,
    });
  }

  function resetForm() {
    setValues(defaultValues(config.fields));
    setErrors({});
    setToast({ tone: "info", message: "Form dikembalikan ke nilai awal." });
  }

  return (
    <div className="space-y-6">
      <ModuleHeader config={config} />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total penyesuaian"
          value={formatDecimal(stats.total)}
          hint="Baris riwayat pada sesi dummy"
        />
        <StatCard
          tone="in"
          label="Stok masuk"
          value={formatDecimal(stats.incoming)}
          hint="Akumulasi kuantitas positif"
        />
        <StatCard
          tone="out"
          label="Stok keluar"
          value={formatDecimal(stats.outgoing)}
          hint="Akumulasi kuantitas negatif"
        />
        <StatCard
          tone="value"
          label="Nilai penyesuaian"
          value={formatCurrency(stats.value)}
          hint="|kuantitas| × biaya satuan"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <Card>
          <CardContent>
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-950">
                  Form penyesuaian stok
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Catat koreksi stok hasil stock opname, barang rusak, atau salah
                  pencatatan. Tidak ada request ke backend.
                </p>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                Mode dummy
              </span>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-5">
              <ResourceForm
                fields={config.fields}
                values={values}
                errors={errors}
                relations={relationOptions}
                onChange={(name, value) => {
                  setValues((current) => ({ ...current, [name]: value }));
                  setErrors((current) => {
                    if (!current[name]) return current;
                    const next = { ...current };
                    delete next[name];
                    return next;
                  });
                }}
              />

              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs leading-relaxed text-amber-800">
                <span className="font-semibold">Arah stok otomatis.</span> Jenis{" "}
                <span className="font-medium">penyesuaian keluar</span> membuat
                kuantitas selalu negatif, sedangkan{" "}
                <span className="font-medium">penyesuaian masuk</span> selalu
                positif. Nilai yang Anda isi akan dinormalisasi saat disimpan.
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <p className="text-xs text-slate-500">
                  {rows.length} penyesuaian tersimpan di sesi ini.
                </p>
                <div className="flex gap-2">
                  <Button type="button" variant="secondary" onClick={resetForm}>
                    Reset
                  </Button>
                  <Button type="submit">Simpan penyesuaian</Button>
                </div>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-950">
                  Riwayat penyesuaian
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Klik detail untuk melihat seluruh field, termasuk catatan dan
                  nilai biaya.
                </p>
              </div>
              <span className="rounded-full bg-brand-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-brand-700">
                {rows.length} data
              </span>
            </div>

            <ResourceTable
              rows={rows}
              columns={config.columns}
              relations={relationOptions}
              canDetail
              onDetail={setDetailRow}
            />
          </CardContent>
        </Card>
      </div>

      <ResourceDrawer open={Boolean(detailRow)} onClose={closeDetail}>
        {detailRow ? <ResourceDetail config={config} row={detailRow} /> : null}
      </ResourceDrawer>

      <ModuleToast toast={toast} onClose={closeToast} />
    </div>
  );
}
