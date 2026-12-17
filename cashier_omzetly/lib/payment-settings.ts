export type QrisSettings = {
  /** Data URL (lama), URL publik Supabase Storage, atau URL gambar QRIS. */
  image: string;
  /** Nama merchant yang ditampilkan di halaman pembayaran. */
  merchant: string;
  updatedAt: string | null;
};

export const QRIS_STORAGE_KEY = "omzetly.payment.qris";
export const QRIS_CHANGE_EVENT = "omzetly-qris-change";
export const QRIS_STORAGE_BUCKET = "qris";

const EMPTY_QRIS: QrisSettings = {
  image: "",
  merchant: "",
  updatedAt: null,
};

function isQrisSettings(value: unknown): value is QrisSettings {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return typeof record.image === "string" && typeof record.merchant === "string";
}

export function getQrisSettings(): QrisSettings {
  if (typeof window === "undefined") return EMPTY_QRIS;
  try {
    const raw = window.localStorage.getItem(QRIS_STORAGE_KEY);
    if (!raw) return EMPTY_QRIS;
    const parsed = JSON.parse(raw) as unknown;
    if (!isQrisSettings(parsed)) return EMPTY_QRIS;
    return {
      image: parsed.image,
      merchant: parsed.merchant,
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : null,
    };
  } catch {
    return EMPTY_QRIS;
  }
}

export function setQrisSettings(next: { image: string; merchant: string }) {
  const payload: QrisSettings = {
    image: next.image.trim(),
    merchant: next.merchant.trim(),
    updatedAt: new Date().toISOString(),
  };
  if (typeof window === "undefined") return payload;
  try {
    window.localStorage.setItem(QRIS_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    throw new Error("Penyimpanan browser penuh. Coba pakai gambar QRIS yang lebih kecil.");
  }
  window.dispatchEvent(new Event(QRIS_CHANGE_EVENT));
  return payload;
}

export function clearQrisSettings() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(QRIS_STORAGE_KEY);
  window.dispatchEvent(new Event(QRIS_CHANGE_EVENT));
}
