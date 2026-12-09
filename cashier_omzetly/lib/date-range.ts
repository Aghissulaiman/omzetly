export type DatePreset =
  | "today"
  | "7d"
  | "30d"
  | "month"
  | "lastMonth"
  | "custom";

export type DateRange = {
  from: string;
  to: string;
};

export const DATE_PRESET_OPTIONS: Array<{
  value: Exclude<DatePreset, "custom">;
  label: string;
}> = [
  { value: "today", label: "Hari ini" },
  { value: "7d", label: "7 hari" },
  { value: "30d", label: "30 hari" },
  { value: "month", label: "Bulan ini" },
  { value: "lastMonth", label: "Bulan lalu" },
];

const rangeFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

const dayMonthFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
});

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function startOfDay(value: Date): Date {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate());
}

export function addDays(value: Date, amount: number): Date {
  const next = new Date(value);
  next.setDate(next.getDate() + amount);
  return next;
}

export function toDateInput(value: Date): string {
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
}

export function parseDateInput(value: string): Date | null {
  const parts = value.split("-").map(Number);
  if (parts.length !== 3 || parts.some((part) => !Number.isFinite(part))) {
    return null;
  }
  const [year, month, day] = parts;
  const date = new Date(year, month - 1, day);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function presetRange(
  preset: Exclude<DatePreset, "custom">,
  now = new Date(),
): DateRange {
  const today = startOfDay(now);

  if (preset === "today") {
    return { from: toDateInput(today), to: toDateInput(today) };
  }

  if (preset === "7d") {
    return { from: toDateInput(addDays(today, -6)), to: toDateInput(today) };
  }

  if (preset === "30d") {
    return { from: toDateInput(addDays(today, -29)), to: toDateInput(today) };
  }

  if (preset === "month") {
    return {
      from: toDateInput(new Date(today.getFullYear(), today.getMonth(), 1)),
      to: toDateInput(today),
    };
  }

  return {
    from: toDateInput(new Date(today.getFullYear(), today.getMonth() - 1, 1)),
    to: toDateInput(new Date(today.getFullYear(), today.getMonth(), 0)),
  };
}

export function previousRange(from: string, to: string): DateRange {
  const fromDate = parseDateInput(from);
  const toDate = parseDateInput(to);

  if (!fromDate || !toDate) {
    const fallback = presetRange("7d");
    return { from: fallback.from, to: fallback.to };
  }

  const days = Math.max(
    1,
    Math.round((toDate.getTime() - fromDate.getTime()) / 86_400_000) + 1,
  );
  const previousTo = addDays(fromDate, -1);
  const previousFrom = addDays(previousTo, -(days - 1));

  return { from: toDateInput(previousFrom), to: toDateInput(previousTo) };
}

export function startOfDayIso(value: string): string | undefined {
  const date = parseDateInput(value);
  if (!date) return undefined;
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    0,
    0,
    0,
    0,
  ).toISOString();
}

export function endOfDayIso(value: string): string | undefined {
  const date = parseDateInput(value);
  if (!date) return undefined;
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    23,
    59,
    59,
    999,
  ).toISOString();
}

export function dayCount(from: string, to: string): number {
  const fromDate = parseDateInput(from);
  const toDate = parseDateInput(to);
  if (!fromDate || !toDate) return 0;
  return Math.max(
    1,
    Math.round((toDate.getTime() - fromDate.getTime()) / 86_400_000) + 1,
  );
}

export function formatRangeLabel(from: string, to: string): string {
  const fromDate = parseDateInput(from);
  const toDate = parseDateInput(to);
  if (!fromDate || !toDate) return "Periode belum dipilih";

  if (from === to) return rangeFormatter.format(fromDate);

  const sameYear = fromDate.getFullYear() === toDate.getFullYear();
  const fromLabel = sameYear
    ? dayMonthFormatter.format(fromDate)
    : rangeFormatter.format(fromDate);

  return `${fromLabel} – ${rangeFormatter.format(toDate)}`;
}

export function formatShortDay(value: string | Date): string {
  const date = value instanceof Date ? value : parseDateInput(value);
  if (!date) return "-";
  return dayMonthFormatter.format(date);
}

/** Normalizes a backend `business_date` value to a `YYYY-MM-DD` key. */
export function dateKey(value: string): string {
  return value.slice(0, 10);
}
