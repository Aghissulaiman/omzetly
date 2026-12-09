"use client";

import { useId, useMemo, useState } from "react";
import {
  BarChart3,
  ReceiptText,
  TrendingUp,
} from "lucide-react";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
} from "@/components/ui";
import {
  formatCompactCurrency,
  formatCompactNumber,
  formatCurrency,
  formatNumber,
} from "@/lib/format";
import { cn } from "@/lib/cn";
import type { TrendPoint } from "@/lib/trend";

export type { TrendPoint } from "@/lib/trend";

type Metric = "revenue" | "transactions";

function niceMax(value: number): number {
  if (value <= 10) return Math.ceil(value);
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const normalized = value / magnitude;
  const step = normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return step * magnitude;
}

export function RevenueTrend({
  points,
  rangeLabel,
}: {
  points: TrendPoint[];
  rangeLabel: string;
}) {
  const [metric, setMetric] = useState<Metric>("revenue");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const gradientId = useId().replaceAll(":", "");

  const values = useMemo(
    () =>
      points.map((point) =>
        metric === "revenue" ? point.revenue : point.transactions,
      ),
    [metric, points],
  );

  if (points.length === 0) {
    return (
      <Card className="h-full">
        <CardHeader>
          <CardTitle>Tren penjualan</CardTitle>
          <CardDescription>{rangeLabel}</CardDescription>
        </CardHeader>
        <CardContent>
          <EmptyState
            title="Belum ada data pada periode ini"
            description="Coba ubah rentang tanggal atau pilih cabang lain."
            icon={<TrendingUp className="h-6 w-6" />}
          />
        </CardContent>
      </Card>
    );
  }

  const width = 720;
  const height = 280;
  const padding = { top: 24, right: 18, bottom: 36, left: 58 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;
  const maxRaw = Math.max(...values, 1);
  const max =
    metric === "revenue" ? niceMax(maxRaw) : Math.max(1, Math.ceil(maxRaw));
  const stepX =
    points.length > 1 ? innerWidth / (points.length - 1) : innerWidth;

  const coordinates = values.map((value, index) => ({
    x:
      points.length === 1
        ? padding.left + innerWidth / 2
        : padding.left + index * stepX,
    y: padding.top + innerHeight - (value / max) * innerHeight,
  }));

  const linePath = coordinates
    .map((point, index) => `${index === 0 ? "M" : "L"}${point.x},${point.y}`)
    .join(" ");
  const areaPath =
    points.length > 1
      ? `${linePath} L${coordinates[coordinates.length - 1].x},${
          padding.top + innerHeight
        } L${coordinates[0].x},${padding.top + innerHeight} Z`
      : "";

  const safeIndex =
    activeIndex !== null && activeIndex < points.length
      ? activeIndex
      : points.length - 1;
  const activePoint = points[safeIndex];
  const activeCoordinate = coordinates[safeIndex];

  const labelEvery = Math.max(1, Math.ceil(points.length / 7));
  const total = values.reduce((sum, value) => sum + value, 0);
  const stroke = metric === "revenue" ? "#2563eb" : "#7c3aed";
  const slotWidth =
    points.length > 1 ? innerWidth / (points.length - 1) : innerWidth;

  return (
    <Card className="h-full">
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle>Tren penjualan</CardTitle>
            <CardDescription>
              {rangeLabel} · {points.length} titik data
            </CardDescription>
          </div>
          <div className="inline-flex w-fit rounded-lg bg-slate-100 p-0.5">
            <button
              type="button"
              onClick={() => setMetric("revenue")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors",
                metric === "revenue"
                  ? "bg-white text-brand-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900",
              )}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Omzet
            </button>
            <button
              type="button"
              onClick={() => setMetric("transactions")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors",
                metric === "transactions"
                  ? "bg-white text-violet-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900",
              )}
            >
              <ReceiptText className="h-3.5 w-3.5" />
              Transaksi
            </button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-slate-500">
              {activePoint.label}
            </p>
            <p className="text-lg font-bold text-slate-950">
              {metric === "revenue"
                ? formatCurrency(activePoint.revenue)
                : `${formatNumber(activePoint.transactions)} transaksi`}
            </p>
          </div>
          <Badge tone={metric === "revenue" ? "info" : "neutral"}>
            Total {metric === "revenue"
              ? formatCurrency(total)
              : `${formatNumber(total)} transaksi`}
          </Badge>
        </div>

        <div className="relative">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-64 w-full"
            role="img"
            aria-label={
              metric === "revenue"
                ? "Grafik omzet penjualan"
                : "Grafik jumlah transaksi"
            }
          >
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={stroke} stopOpacity="0.22" />
                <stop offset="100%" stopColor={stroke} stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {[0, 1, 2, 3, 4].map((line) => {
              const y = padding.top + (innerHeight / 4) * line;
              const rawValue = max - (max / 4) * line;
              const value =
                metric === "revenue" ? rawValue : Math.round(rawValue);
              return (
                <g key={line}>
                  <line
                    x1={padding.left}
                    x2={width - padding.right}
                    y1={y}
                    y2={y}
                    stroke="#e2e8f0"
                    strokeDasharray={line === 4 ? "0" : "4 6"}
                    strokeWidth={1}
                  />
                  <text
                    x={padding.left - 10}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-slate-400"
                    fontSize="11"
                  >
                    {metric === "revenue"
                      ? formatCompactCurrency(value)
                      : formatCompactNumber(value)}
                  </text>
                </g>
              );
            })}

            {points.length > 1 ? (
              <path d={areaPath} fill={`url(#${gradientId})`} />
            ) : null}

            {points.length > 1 ? (
              <path
                d={linePath}
                fill="none"
                stroke={stroke}
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : null}

            {coordinates.map((point, index) => (
              <circle
                key={points[index].key}
                cx={point.x}
                cy={point.y}
                r={activeIndex === index ? 5 : 3}
                fill="#ffffff"
                stroke={stroke}
                strokeWidth={activeIndex === index ? 3 : 2}
              />
            ))}

            {activeCoordinate ? (
              <line
                x1={activeCoordinate.x}
                x2={activeCoordinate.x}
                y1={padding.top}
                y2={padding.top + innerHeight}
                stroke={stroke}
                strokeOpacity={0.25}
                strokeDasharray="3 4"
              />
            ) : null}

            {points.map((point, index) => {
              const left =
                points.length === 1
                  ? padding.left
                  : coordinates[index].x - slotWidth / 2;
              return (
                <rect
                  key={`hit-${point.key}`}
                  x={left}
                  y={padding.top}
                  width={points.length === 1 ? innerWidth : slotWidth}
                  height={innerHeight}
                  fill="transparent"
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseLeave={() => setActiveIndex(null)}
                  onFocus={() => setActiveIndex(index)}
                  onBlur={() => setActiveIndex(null)}
                  tabIndex={0}
                  aria-label={`${point.label}: ${
                    metric === "revenue"
                      ? formatCurrency(point.revenue)
                      : `${formatNumber(point.transactions)} transaksi`
                  }`}
                />
              );
            })}

            {points.map((point, index) => {
              if (
                index % labelEvery !== 0 &&
                index !== points.length - 1
              ) {
                return null;
              }
              return (
                <text
                  key={`label-${point.key}`}
                  x={coordinates[index].x}
                  y={height - 12}
                  textAnchor="middle"
                  className="fill-slate-400"
                  fontSize="11"
                >
                  {point.label}
                </text>
              );
            })}
          </svg>
        </div>
      </CardContent>
    </Card>
  );
}
