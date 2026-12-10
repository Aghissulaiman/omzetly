"use client";

import { RefreshCw, Search, X } from "lucide-react";
import { Input, Select } from "@/components/ui";
import type {
  ProductAvailability,
  ProductCategory,
  ProductFilterState,
} from "../types";
import { productAvailabilityLabel } from "../types";

const availabilityOptions: Array<{
  value: "" | ProductAvailability;
  label: string;
}> = [
  { value: "", label: "Semua ketersediaan" },
  { value: "available", label: productAvailabilityLabel.available },
  { value: "low", label: productAvailabilityLabel.low },
  { value: "out", label: productAvailabilityLabel.out },
  { value: "inactive", label: productAvailabilityLabel.inactive },
];

export function ProductFilters({
  filters,
  categories,
  totalCount,
  filteredCount,
  onChange,
  onReset,
  onRefresh,
  refreshing,
}: {
  filters: ProductFilterState;
  categories: ProductCategory[];
  totalCount: number;
  filteredCount: number;
  onChange: (next: ProductFilterState) => void;
  onReset: () => void;
  onRefresh: () => void;
  refreshing: boolean;
}) {
  const hasFilter =
    Boolean(filters.query.trim()) ||
    Boolean(filters.categoryId) ||
    Boolean(filters.availability);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <Input
            className="pl-10"
            placeholder="Cari nama, SKU, atau barcode produk..."
            value={filters.query}
            onChange={(event) =>
              onChange({ ...filters, query: event.target.value })
            }
            aria-label="Cari produk"
          />
        </div>

        <Select
          value={filters.categoryId}
          onChange={(event) =>
            onChange({ ...filters, categoryId: event.target.value })
          }
          aria-label="Filter kategori"
        >
          <option value="">Semua kategori</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </Select>

        <Select
          value={filters.availability}
          onChange={(event) =>
            onChange({
              ...filters,
              availability: event.target.value as
                | ""
                | ProductAvailability,
            })
          }
          aria-label="Filter ketersediaan"
        >
          {availabilityOptions.map((option) => (
            <option key={option.value || "all"} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw
              className={refreshing ? "h-4 w-4 animate-spin" : "h-4 w-4"}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Muat ulang</span>
          </button>
          {hasFilter ? (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              Reset
            </button>
          ) : null}
        </div>
      </div>

      <p className="mt-3 text-xs text-slate-500">
        Menampilkan{" "}
        <span className="font-semibold text-slate-700">{filteredCount}</span>{" "}
        dari{" "}
        <span className="font-semibold text-slate-700">{totalCount}</span>{" "}
        produk
        {refreshing ? " · memperbarui data..." : ""}
      </p>
    </div>
  );
}
