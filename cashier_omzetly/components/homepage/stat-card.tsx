import type { ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { Card } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatPercent } from "@/lib/format";

export type StatTone = "brand" | "soft" | "amber" | "violet" | "emerald";

const tones: Record<StatTone, string> = {
  brand: "bg-brand-50 text-brand-700",
  soft: "bg-brand-100 text-brand-800",
  amber: "bg-amber-50 text-amber-700",
  violet: "bg-violet-50 text-violet-700",
  emerald: "bg-emerald-50 text-emerald-700",
};

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "brand",
  delta,
  invertDelta = false,
  deltaLabel = "vs periode sebelumnya",
}: {
  label: string;
  value: string;
  hint?: string;
  icon: ReactNode;
  tone?: StatTone;
  delta?: number | null;
  invertDelta?: boolean;
  deltaLabel?: string;
}) {
  const numericDelta =
    typeof delta === "number" && Number.isFinite(delta) ? delta : null;
  const hasDelta = numericDelta !== null;
  const positive = numericDelta !== null && numericDelta > 0;
  const negative = numericDelta !== null && numericDelta < 0;
  const good = invertDelta ? negative : positive;
  const bad = invertDelta ? positive : negative;

  return (
    <Card className="relative overflow-hidden p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            {label}
          </p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-950">
            {value}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            {hasDelta ? (
              <>
                <span
                  className={cn(
                    "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-semibold",
                    good && "bg-emerald-50 text-emerald-700",
                    bad && "bg-rose-50 text-rose-700",
                    !good && !bad && "bg-slate-100 text-slate-600",
                  )}
                >
                  {positive ? (
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  ) : negative ? (
                    <ArrowDownRight className="h-3.5 w-3.5" />
                  ) : null}
                  {formatPercent(Math.abs(numericDelta ?? 0))}
                </span>
                <span className="text-slate-400">{deltaLabel}</span>
              </>
            ) : null}
            {hint ? <span className="text-slate-500">{hint}</span> : null}
          </div>
        </div>
        <span
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
            tones[tone],
          )}
        >
          {icon}
        </span>
      </div>
    </Card>
  );
}
