const currencyFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });
const decimalFormatter = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });

const dateFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

const shortDateFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
});

const dateTimeFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

/** Strip trailing zeros from decimal strings returned by the API (e.g. "200.0000" -> "200"). */
export function normalizeDecimalString(value: unknown): string {
  const text = String(value ?? "");
  if (!/^-?\d+(?:\.\d+)?$/.test(text) || !text.includes(".")) return text;
  return text.replace(/0+$/, "").replace(/\.$/, "");
}

/** Only normalize values that look like padded numeric columns, leave ordinary text intact. */
export function normalizePaddedDecimal(value: unknown): string {
  const text = String(value ?? "");
  return /^-?\d+\.\d*0{2,}$/.test(text) ? normalizeDecimalString(text) : text;
}

export function formatCurrency(value: string | number | null | undefined): string {
  return currencyFormatter.format(Number(value ?? 0));
}

export function formatNumber(value: string | number | null | undefined): string {
  return numberFormatter.format(Number(value ?? 0));
}

export function formatDecimal(value: string | number | null | undefined): string {
  return decimalFormatter.format(Number(value ?? 0));
}

export function formatDate(value: string | Date): string {
  return dateFormatter.format(new Date(value));
}

export function formatShortDate(value: string | Date): string {
  return shortDateFormatter.format(new Date(value));
}

export function formatDateTime(value: string | Date): string {
  return dateTimeFormatter.format(new Date(value));
}

export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function roleLabel(role: string): string {
  const labels: Record<string, string> = {
    owner: "Owner",
    admin: "Admin",
    manager: "Manajer",
    cashier: "Kasir",
    inventory_staff: "Staf Gudang",
    viewer: "Penonton",
  };
  return labels[role] ?? role;
}

export function channelLabel(channel: string): string {
  const labels: Record<string, string> = {
    in_store: "Toko",
    online: "Online",
    manual: "Manual",
    other: "Lainnya",
  };
  return labels[channel] ?? channel;
}

export function statusLabel(status: string): string {
  const labels: Record<string, string> = {
    draft: "Draft",
    completed: "Selesai",
    voided: "Dibatalkan",
    refunded: "Dikembalikan",
  };
  return labels[status] ?? status;
}
