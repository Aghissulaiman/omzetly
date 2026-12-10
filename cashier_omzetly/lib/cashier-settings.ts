export const CASHIER_BARCODE_ENABLED_KEY = "omzetly.cashier.barcodeEnabled";

export function getCashierBarcodeEnabled(): boolean {
  if (typeof window === "undefined") return false;
  // Aktif secara default agar scanner langsung bisa dipakai; pengguna tetap
  // bisa mematikannya lewat Pengaturan.
  const stored = window.localStorage.getItem(CASHIER_BARCODE_ENABLED_KEY);
  return stored === null ? true : stored === "1";
}

export function setCashierBarcodeEnabled(enabled: boolean) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(CASHIER_BARCODE_ENABLED_KEY, enabled ? "1" : "0");
}
