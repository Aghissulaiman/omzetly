"use client";

import type { ReactNode } from "react";
import { CalendarRange, RotateCcw, SlidersHorizontal } from "lucide-react";
import { Button, Card, Input, Select } from "@/components/ui";
import {
  DATE_PRESET_OPTIONS,
  presetRange,
  type DatePreset,
} from "@/lib/date-range";
import { cn } from "@/lib/cn";

export type DashboardFilterValue = {
  preset: DatePreset;
  from: string;
  to: string;
  branchId: string;
};

type Props = {
  value: DashboardFilterValue;
  branches: Array<{ id: string; name: string }>;
  rangeLabel: string;
  days: number;
  loading: boolean;
  onChange: (next: DashboardFilterValue) => void;
  onApply: (next: DashboardFilterValue) => void;
  onReset: () => void;
};

function PresetButton({
  active,
  children,
  onClick,
}: {
  active: boolean;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors",
        active
          ? "bg-white text-brand-700 shadow-sm ring-1 ring-slate-200"
          : "text-slate-600 hover:text-slate-900",
      )}
    >
      {children}
    </button>
  );
}

export function DashboardFilters({
  value,
  branches,
  rangeLabel,
  days,
  loading,
  onChange,
  onApply,
  onReset,
}: Props) {
  function selectPreset(preset: Exclude<DatePreset, "custom">) {
    const range = presetRange(preset);
    const next = { ...value, preset, from: range.from, to: range.to };
    onChange(next);
    onApply(next);
  }

  function changeDate(field: "from" | "to", date: string) {
    onChange({ ...value, [field]: date, preset: "custom" });
  }

  function changeBranch(branchId: string) {
    const next = { ...value, branchId };
    onChange(next);
    onApply(next);
  }

  return (
    <Card className="overflow-hidden border-slate-200/90">
      <div className="h-0.5 w-full bg-gradient-to-r from-brand-500 via-brand-400 to-indigo-400 opacity-80" />
      <div className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
              <CalendarRange className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-semibold text-slate-950">
                Filter periode &amp; cabang
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {rangeLabel} · {days} hari ·{" "}
                {value.branchId
                  ? branches.find((branch) => branch.id === value.branchId)
                      ?.name ?? "Cabang terpilih"
                  : "Semua cabang"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1">
            {DATE_PRESET_OPTIONS.map((preset) => (
              <PresetButton
                key={preset.value}
                active={value.preset === preset.value}
                onClick={() => selectPreset(preset.value)}
              >
                {preset.label}
              </PresetButton>
            ))}
            <PresetButton
              active={value.preset === "custom"}
              onClick={() => onChange({ ...value, preset: "custom" })}
            >
              Kustom
            </PresetButton>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.2fr_auto]">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-600">
              Dari tanggal
            </span>
            <Input
              type="date"
              value={value.from}
              max={value.to || undefined}
              onChange={(event) => changeDate("from", event.target.value)}
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-600">
              Sampai tanggal
            </span>
            <Input
              type="date"
              value={value.to}
              min={value.from || undefined}
              onChange={(event) => changeDate("to", event.target.value)}
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-600">Cabang</span>
            <Select
              value={value.branchId}
              onChange={(event) => changeBranch(event.target.value)}
            >
              <option value="">Semua cabang</option>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </Select>
          </label>

          <div className="flex items-end gap-2">
            <Button
              type="button"
              className="w-full gap-2 sm:w-auto"
              onClick={() => onApply(value)}
              disabled={loading}
            >
              <SlidersHorizontal className="h-4 w-4" />
              {loading ? "Memuat..." : "Terapkan"}
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="gap-2"
              onClick={onReset}
              disabled={loading}
              aria-label="Reset filter"
            >
              <RotateCcw className="h-4 w-4" />
              <span className="hidden sm:inline">Reset</span>
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}
