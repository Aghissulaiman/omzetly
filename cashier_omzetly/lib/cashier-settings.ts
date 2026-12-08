export const CASHIER_BARCODE_ENABLED_KEY = "omzetly.cashier.barcodeEnabled";

export function getCashierBarcodeEnabled(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(CASHIER_BARCODE_ENABLED_KEY) === "1";
}

export function setCashierBarcodeEnabled(enabled: boolean) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(CASHIER_BARCODE_ENABLED_KEY, enabled ? "1" : "0");
}
