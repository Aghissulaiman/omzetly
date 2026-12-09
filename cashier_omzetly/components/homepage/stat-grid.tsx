import type { ReactNode } from "react";
import { StatCard, type StatTone } from "./stat-card";

export type DashboardMetric = {
  label: string;
  value: string;
  hint?: string;
  icon: ReactNode;
  tone?: StatTone;
  delta?: number | null;
  invertDelta?: boolean;
};

export function StatGrid({ metrics }: { metrics: DashboardMetric[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {metrics.map((metric) => (
        <StatCard key={metric.label} {...metric} />
      ))}
    </div>
  );
}
