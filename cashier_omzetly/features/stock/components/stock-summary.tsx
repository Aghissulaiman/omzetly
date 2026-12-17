"use client";

import { AlertTriangle, Boxes, CheckCircle2, XCircle } from "lucide-react";
import { cn } from "@/lib/cn";
import type { StockStatus, StockSummary } from "../types";

type SummaryKey = "" | StockStatus;

const cards: Array<{
  key: SummaryKey;
  label: string;
  icon: typeof Boxes;
  activeClass: string;
  iconClass: string;
}> = [
  {
    key: "",
    label: "Total bahan",
    icon: Boxes,
    activeClass: "border-brand-300 bg-brand-50/60",
    iconClass: "bg-brand-100 text-brand-700",
  },
  {
    key: "safe",
    label: "Aman",
    icon: CheckCircle2,
    activeClass: "border-emerald-300 bg-emerald-50/70",
    iconClass: "bg-emerald-100 text-emerald-700",
  },
  {
    key: "low",
    label: "Menipis",
    icon: AlertTriangle,
    activeClass: "border-amber-300 bg-amber-50/70",
    iconClass: "bg-amber-100 text-amber-700",
  },
  {
    key: "out",
    label: "Habis",
    icon: XCircle,
    activeClass: "border-rose-300 bg-rose-50/70",
    iconClass: "bg-rose-100 text-rose-700",
  },
];

export function StockSummaryCards({
  summary,
  activeStatus,
  onSelect,
}: {
  summary: StockSummary;
  activeStatus: SummaryKey;
  onSelect: (status: SummaryKey) => void;
}) {
  const counts: Record<SummaryKey, number> = {
    "": summary.total,
    safe: summary.safe,
    low: summary.low,
    out: summary.out,
  };

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        const active = activeStatus === card.key;

        return (
          <button
            key={card.key || "all"}
            type="button"
            onClick={() => onSelect(card.key)}
            aria-pressed={active}
            className={cn(
              "flex items-center gap-3 rounded-2xl border bg-white p-3 text-left shadow-sm transition hover:border-slate-300",
              active ? card.activeClass : "border-slate-200",
            )}
          >
            <span
              className={cn(
                "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                card.iconClass,
              )}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-xl font-bold leading-tight text-slate-900">
                {counts[card.key]}
              </span>
              <span className="block truncate text-xs font-medium text-slate-500">
                {card.label}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
