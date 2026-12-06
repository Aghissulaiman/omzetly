"use client";

import type { ReactNode } from "react";
import { RefreshCw, Search, X } from "lucide-react";
import { Input, Select } from "@/components/ui";
import type { SalesFilterState } from "../types";
import {
  saleChannelOptions,
  salePaymentOptions,
  saleStatusOptions,
} from "../types";

type Props = {
  filters: SalesFilterState;
  totalCount: number;
  filteredCount: number;
  onChange: (next: SalesFilterState) => void;
  onApply: (next: SalesFilterState) => void;
  onReset: () => void;
  onRefresh: () => void;
  refreshing: boolean;
};

function FilterField({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-medium text-slate-600">{label}</span>
      {children}
    </label>
  );
}

export function SalesFilters({
  filters,
  totalCount,
  filteredCount,
  onChange,
  onApply,
  onReset,
  onRefresh,
  refreshing,
}: Props) {
  const hasFilter =
    Boolean(filters.search.trim()) ||
    Boolean(filters.status) ||
    Boolean(filters.channel) ||
    Boolean(filters.fromDate) ||
    Boolean(filters.toDate) ||
    Boolean(filters.payment);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault();
          onApply(filters);
        }}
      >
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <Input
            className="pl-10"
            placeholder="Cari nomor transaksi..."
            value={filters.search}
            onChange={(event) =>
              onChange({ ...filters, search: event.target.value })
            }
            aria-label="Cari nomor transaksi"
          />
        </div>
        <button
          type="submit"
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-700"
        >
          Cari transaksi
        </button>
      </form>

      <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <FilterField label="Status">
          <Select
            value={filters.status}
            onChange={(event) =>
              onApply({ ...filters, status: event.target.value })
            }
          >
            {saleStatusOptions.map((option) => (
              <option key={option.value || "all"} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </FilterField>

        <FilterField label="Channel">
          <Select
            value={filters.channel}
            onChange={(event) =>
              onApply({ ...filters, channel: event.target.value })
            }
          >
            {saleChannelOptions.map((option) => (
              <option key={option.value || "all"} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </FilterField>

        <FilterField label="Metode bayar">
          <Select
            value={filters.payment}
            onChange={(event) =>
              onChange({ ...filters, payment: event.target.value })
            }
          >
            {salePaymentOptions.map((option) => (
              <option key={option.value || "all"} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </FilterField>

        <FilterField label="Dari tanggal">
          <Input
            type="date"
            value={filters.fromDate}
            max={filters.toDate || undefined}
            onChange={(event) =>
              onApply({ ...filters, fromDate: event.target.value })
            }
          />
        </FilterField>

        <FilterField label="Sampai tanggal">
          <Input
            type="date"
            value={filters.toDate}
            min={filters.fromDate || undefined}
            onChange={(event) =>
              onApply({ ...filters, toDate: event.target.value })
            }
          />
        </FilterField>
      </div>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-500">
          Menampilkan{" "}
          <span className="font-semibold text-slate-700">{filteredCount}</span>{" "}
          dari{" "}
          <span className="font-semibold text-slate-700">{totalCount}</span>{" "}
          transaksi
          {refreshing ? " · memperbarui data..." : ""}
        </p>

        <div className="flex items-center gap-2">
          {hasFilter ? (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              Reset
            </button>
          ) : null}
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw
              className={refreshing ? "h-4 w-4 animate-spin" : "h-4 w-4"}
              aria-hidden="true"
            />
            Muat ulang
          </button>
        </div>
      </div>
    </div>
  );
}
