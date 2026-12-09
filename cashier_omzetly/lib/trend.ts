import {
  addDays,
  dateKey,
  dayCount,
  formatShortDay,
  parseDateInput,
  toDateInput,
} from "./date-range";

export type TrendRow = {
  business_date: string;
  net_sales?: string | number | null;
  transaction_count?: string | number | null;
};

export type TrendPoint = {
  key: string;
  label: string;
  revenue: number;
  transactions: number;
};

type AggregatedPoint = {
  revenue: number;
  transactions: number;
};

function aggregateRows(rows: TrendRow[]): Map<string, AggregatedPoint> {
  const grouped = new Map<string, AggregatedPoint>();

  for (const row of rows) {
    const key = dateKey(row.business_date);
    const current = grouped.get(key) ?? { revenue: 0, transactions: 0 };
    current.revenue += Number(row.net_sales ?? 0);
    current.transactions += Number(row.transaction_count ?? 0);
    grouped.set(key, current);
  }

  return grouped;
}

/**
 * Builds a continuous daily series for a date range. Ranges longer than 45
 * days are grouped into weekly buckets so the chart stays readable.
 */
export function buildTrendPoints(
  rows: TrendRow[],
  from: string,
  to: string,
): TrendPoint[] {
  const grouped = aggregateRows(rows);
  const fromDate = parseDateInput(from);
  const toDate = parseDateInput(to);
  if (!fromDate || !toDate) return [];

  const days = dayCount(from, to);

  if (days <= 45) {
    return Array.from({ length: days }, (_, index) => {
      const date = addDays(fromDate, index);
      const key = toDateInput(date);
      const point = grouped.get(key);
      return {
        key,
        label: formatShortDay(date),
        revenue: point?.revenue ?? 0,
        transactions: point?.transactions ?? 0,
      };
    });
  }

  const points: TrendPoint[] = [];
  let cursor = fromDate;

  while (cursor <= toDate) {
    const bucketEndCandidate = addDays(cursor, 6);
    const bucketEnd =
      bucketEndCandidate > toDate ? toDate : bucketEndCandidate;
    let revenue = 0;
    let transactions = 0;

    for (let day = cursor; day <= bucketEnd; day = addDays(day, 1)) {
      const point = grouped.get(toDateInput(day));
      revenue += point?.revenue ?? 0;
      transactions += point?.transactions ?? 0;
    }

    points.push({
      key: toDateInput(cursor),
      label: formatShortDay(cursor),
      revenue,
      transactions,
    });
    cursor = addDays(bucketEnd, 1);
  }

  return points;
}
