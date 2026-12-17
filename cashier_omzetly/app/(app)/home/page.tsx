"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useRouter } from "next/navigation";
import { Camera, ScanBarcode, StopCircle, RotateCcw } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
} from "@/components/ui";
import { apiGet, apiSend } from "@/lib/api/browser";
import {
  barcodeScannerErrorMessage,
  playScanSuccessSound,
  startBarcodeScanner,
  unlockScanAudio,
  type BarcodeScannerControls,
} from "@/lib/barcode-scanner";
import { getCashierBarcodeEnabled } from "@/lib/cashier-settings";
import { PENDING_ORDER_STORAGE_KEY, type PendingOrder } from "@/lib/checkout";
import { formatCurrency, formatNumber } from "@/lib/format";
import { isDataChange, subscribeRealtime } from "@/lib/realtime";

type Product = {
  id: string;
  name: string;
  sku?: string | null;
  barcode?: string | null;
  image_url?: string | null;
  sale_price?: string | number;
  is_active?: boolean;
  status?: string;
};

type Branch = {
  id: string;
  name: string;
  address?: string | null;
  phone?: string | null;
  is_active?: boolean;
};

type SessionResponse = {
  authenticated?: boolean;
  user?: {
    displayName?: string;
    tenantName?: string;
  };
};

type CartItem = {
  productId: string;
  name: string;
  price: number;
  qty: number;
};

function newReceiptNumber() {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `POS-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

function subscribeToSettings() {
  return () => {};
}

function getServerBarcodeEnabled() {
  return false;
}

export default function PosPage() {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [branchId, setBranchId] = useState("");
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [cashReceived, setCashReceived] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [orderType, setOrderType] = useState("Dine In");
  const [tenantName, setTenantName] = useState("");
  const [cashierName, setCashierName] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const barcodeEnabled = useSyncExternalStore(
    subscribeToSettings,
    getCashierBarcodeEnabled,
    getServerBarcodeEnabled,
  );
  const [barcodeInput, setBarcodeInput] = useState("");
  const [scanResult, setScanResult] = useState<Product | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [scanning, setScanning] = useState(false); // armed/detecting
  const [scanFeedback, setScanFeedback] = useState("Buka kamera dulu, lalu klik Scan.");
  const restoreHandled = useRef(false);
  const quickAddHandled = useRef(false);
  const restoreDoneRef = useRef(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const scannerRef = useRef<BarcodeScannerControls | null>(null);
  const scanSessionRef = useRef(0);
  const scanStartingRef = useRef(false);
  const lastScanRef = useRef<{ value: string; at: number } | null>(null);
  const badScanRef = useRef<Map<string, number>>(new Map());
  const armedRef = useRef(false);
  const pendingRef = useRef<{ value: string; count: number } | null>(null);
  const productsRef = useRef<Product[]>([]);
  const addByBarcodeRef = useRef<(code: string, options?: { focus?: boolean; fromCamera?: boolean }) => boolean>(() => false);

  const refreshProducts = useCallback(async () => {
    try {
      const response = await apiGet<Product[]>(
        `/products?limit=100&sort=updated_at&order=desc&_ts=${Date.now()}`,
      );
      const next = (Array.isArray(response.data) ? response.data : []).filter(
        (item) => item.is_active !== false,
      );
      setProducts(next);
      productsRef.current = next;
    } catch {
      // Biarkan daftar terakhir tetap tampil jika pembaruan gagal.
    }
  }, []);

  // Stok/produk berubah dari halaman lain langsung muncul di kasir tanpa refresh (WebSocket + fallback).
  useEffect(() => {
    return subscribeRealtime((message) => {
      if (
        isDataChange(message, [
          "products",
          "sales",
          "stock_movements",
          "recipes",
        ])
      ) {
        void refreshProducts();
      }
    });
  }, [refreshProducts]);

  // Setelah transaksi selesai, halaman success minta POS refresh.
  useEffect(() => {
    try {
      const flag = sessionStorage.getItem("omzetly:pos-refresh");
      if (flag) {
        sessionStorage.removeItem("omzetly:pos-refresh");
        void refreshProducts();
      }
    } catch {}
  }, [refreshProducts]);

  // Refresh saat kembali ke tab/halaman (mis. setelah selesai transaksi)
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void refreshProducts();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [refreshProducts]);

  // Auto-save keranjang & metode bayar ke sessionStorage (tanpa tombol manual).
  useEffect(() => {
    if (loading) return;
    if (!restoreDoneRef.current) return;
    const timer = window.setTimeout(() => {
      const activeBranch = branches.find((b) => b.id === branchId);
      if (!activeBranch) return;
      if (cart.length === 0) {
        try {
          window.sessionStorage.removeItem(PENDING_ORDER_STORAGE_KEY);
        } catch {}
        return;
      }
      const currentTotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
      const cashNum = parseFloat(cashReceived) || 0;
      const payload: PendingOrder = {
        branchId: activeBranch.id,
        branchName: activeBranch.name,
        branchAddress: activeBranch.address || undefined,
        branchPhone: activeBranch.phone || undefined,
        tenantName,
        cashierName,
        customerName,
        orderType,
        receiptNumber: newReceiptNumber(),
        items: cart.map((item) => ({
          productId: item.productId,
          name: item.name,
          price: item.price,
          qty: item.qty,
        })),
        subtotal: currentTotal,
        total: currentTotal,
        paymentMethod,
        cashReceived:
          paymentMethod === "cash" ? cashNum : paymentMethod === "e_wallet" ? currentTotal : 0,
        change: paymentMethod === "cash" ? Math.max(0, cashNum - currentTotal) : 0,
        createdAt: new Date().toISOString(),
      };
      try {
        window.sessionStorage.setItem(PENDING_ORDER_STORAGE_KEY, JSON.stringify(payload));
      } catch {}
    }, 250);
    return () => window.clearTimeout(timer);
  }, [cart, paymentMethod, cashReceived, customerName, orderType, branchId, branches, tenantName, cashierName, loading]);

  useEffect(() => {
    return () => {
      scanSessionRef.current += 1;
      scannerRef.current?.stop();
      scannerRef.current = null;
    };
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      const [pRes, bRes, sRes] = await Promise.allSettled([
        apiGet<Product[]>(`/products?limit=100&sort=updated_at&order=desc&_ts=${Date.now()}`),
        apiGet<Branch[]>("/branches?limit=100"),
        fetch("/api/auth/session", { cache: "no-store" }).then(
          (response) => response.json() as Promise<SessionResponse>,
        ),
      ]);
      if (!active) return;

      const errors: string[] = [];
      let loadedProducts: Product[] = [];
      if (pRes.status === "fulfilled") {
        loadedProducts = (
          Array.isArray(pRes.value.data) ? pRes.value.data : []
        ).filter((x) => x.is_active !== false);
        setProducts(loadedProducts);
        productsRef.current = loadedProducts;
      } else {
        errors.push(
          pRes.reason instanceof Error
            ? pRes.reason.message
            : "Gagal memuat produk.",
        );
      }

      if (bRes.status === "fulfilled") {
        const b = Array.isArray(bRes.value.data) ? bRes.value.data : [];
        setBranches(b);
        if (b[0]?.id) setBranchId((cur) => cur || b[0].id);
      } else {
        errors.push(
          bRes.reason instanceof Error
            ? bRes.reason.message
            : "Gagal memuat cabang.",
        );
      }

      if (
        sRes.status === "fulfilled" &&
        sRes.value.authenticated &&
        sRes.value.user
      ) {
        setTenantName(sRes.value.user.tenantName ?? "");
        setCashierName(sRes.value.user.displayName ?? "");
      }

          // Pulihkan pesanan yang belum dibayar saat kasir kembali ke POS (satu kali saat load).
      if (!restoreHandled.current) {
        restoreHandled.current = true;
        try {
          const raw = window.sessionStorage.getItem(PENDING_ORDER_STORAGE_KEY);
          if (raw) {
            const order = JSON.parse(raw) as PendingOrder;
            if (Array.isArray(order.items) && order.items.length > 0) {
              setCart(
                order.items.map((item) => ({
                  productId: item.productId,
                  name: item.name,
                  price: Number(item.price) || 0,
                  qty: Number(item.qty) || 1,
                })),
              );
              setPaymentMethod(order.paymentMethod || "cash");
              setCashReceived(
                order.paymentMethod === "cash" && order.cashReceived
                  ? String(order.cashReceived)
                  : "",
              );
              setCustomerName(order.customerName ?? "");
              setOrderType(order.orderType || "Dine In");
              if (order.branchId) setBranchId(order.branchId);
            }
          }
        } catch {
          // Abaikan pesanan tersimpan yang rusak.
        }
        restoreDoneRef.current = true;
      }

      // Aksi cepat dari halaman produk: tambahkan produk yang dipilih ke keranjang.
      if (!quickAddHandled.current) {
        quickAddHandled.current = true;
        const productId = new URLSearchParams(window.location.search).get(
          "product",
        );
        const selectedProduct = productId
          ? loadedProducts.find((item) => item.id === productId)
          : undefined;
        if (selectedProduct) {
          setCart((current) => {
            const found = current.find(
              (item) => item.productId === selectedProduct.id,
            );
            if (found) {
              return current.map((item) =>
                item.productId === selectedProduct.id
                  ? { ...item, qty: item.qty + 1 }
                  : item,
              );
            }
            return [
              ...current,
              {
                productId: selectedProduct.id,
                name: selectedProduct.name,
                price: Number(selectedProduct.sale_price ?? 0),
                qty: 1,
              },
            ];
          });
        }
        if (productId)
          window.history.replaceState(window.history.state, "", "/home");
      }

      if (errors.length) setError(errors.join(" "));
      setLoading(false);
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  function focusBarcodeInput() {
    if (typeof window === "undefined") return;
    window.setTimeout(() => {
      document.getElementById("cashier-barcode-input")?.focus();
    }, 0);
  }

  function findScannedProduct(codeRaw: string): Product | undefined {
    const normalized = codeRaw.trim().toLowerCase();
    if (!normalized) return undefined;
    const list = productsRef.current.length > 0 ? productsRef.current : products;
    // Exact match only. Prefix-matching ID caused random/wrong matches from noisy camera reads.
    const exact = list.find((p) => {
      const sku = (p.sku ?? "").trim().toLowerCase();
      const barcode = (p.barcode ?? "").trim().toLowerCase();
      return (barcode && barcode === normalized) || (sku && sku === normalized);
    });
    if (exact) return exact;
    return list.find((p) => p.id.toLowerCase() === normalized);
  }

  function addByBarcode(codeRaw: string, options: { focus?: boolean; fromCamera?: boolean } = {}): boolean {
    const code = codeRaw.trim();
    if (!code) return false;
    const now = Date.now();
    if (
      lastScanRef.current &&
      lastScanRef.current.value === code &&
      now - lastScanRef.current.at < 1500
    ) {
      return true; // already handled recently
    }

    const shouldFocus = options.focus !== false;
    const product = findScannedProduct(code);
    if (!product) {
      // Jangan cooldown kalau tidak ketemu: seringnya ini hasil baca salah/acak.
      // Biarkan scan lanjut sampai ketemu kode yang benar.
      setScanResult(null);
      setScanError(`Barcode terbaca: "${code}" tapi tidak cocok produk mana pun. Pastikan barcode ini terdaftar di SKU/barcode produk, lalu dekatkan & tahan sampai fokus.`);
      setScanFeedback("Kode terbaca tapi tidak terdaftar. Coba dekatkan & tahan.");
      if (shouldFocus) focusBarcodeInput();
      return false;
    }

    lastScanRef.current = { value: code, at: now };
    addToCart(product);
    setScanResult(product);
    setNotice(`Ditambahkan: ${product.name}`);
    setScanError(null);
    setBarcodeInput("");
    setScanFeedback(`Berhasil: ${product.name}`);
    if (shouldFocus) focusBarcodeInput();
    playScanSuccessSound();
    try {
      if (navigator.vibrate) navigator.vibrate([40, 30, 60]);
    } catch {}
    return true;
  }

  useEffect(() => {
    if (!barcodeEnabled) return;
    const timer = window.setTimeout(() => {
      document.getElementById("cashier-barcode-input")?.focus();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [barcodeEnabled]);

  useEffect(() => {
    addByBarcodeRef.current = addByBarcode;
  });
  useEffect(() => {
    if (!barcodeEnabled) return;
    let buffer = "";
    let lastAt = 0;
    function onKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]'))
        return;
      const now = Date.now();
      if (now - lastAt > 450) buffer = "";
      lastAt = now;
      if (event.key === "Enter") {
        const code = buffer.trim();
        buffer = "";
        if (code.length >= 3 && code.length <= 64) {
          event.preventDefault();
          addByBarcodeRef.current(code);
        }
        return;
      }
      if (event.key.length === 1) buffer += event.key;
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [barcodeEnabled]);

  async function startCamera() {
    setScanError(null);
    if (scannerRef.current || scanStartingRef.current) return;
    const video = videoRef.current;
    if (!video) {
      setScanError("Kamera belum siap. Coba lagi sebentar.");
      return;
    }
    scanStartingRef.current = true;
    const session = ++scanSessionRef.current;
    pendingRef.current = null;
    setScanFeedback("Kamera aktif. Arahkan barcode lalu klik Scan.");
    try {
      const scanner = await startBarcodeScanner(
        video,
        (detection) => {
          if (!armedRef.current) return;
          const value = detection.value.trim();
          if (!value || value.length < 4) return;
          // skip codes that were already tried and not found recently (noise)
          const badAt = badScanRef.current.get(value);
          if (badAt && Date.now() - badAt < 5000) return;

          // Fast path: if code matches a known product, accept immediately (accurate & fast).
          const direct = findScannedProduct(value);
          if (direct) {
            pendingRef.current = null;
            const matched = addByBarcode(value, { focus: false, fromCamera: true });
            if (matched) {
              armedRef.current = false;
              setScanning(false);
              setScanFeedback(`Berhasil: ${direct.name}`);
            }
            return;
          }

          // Not a known product: require 2 consistent reads to avoid random-noise spam,
          // then show a gentle message and keep scanning.
          const prev = pendingRef.current;
          if (!prev || prev.value !== value) {
            pendingRef.current = { value, count: 1 };
            setScanFeedback(`Membaca barcode...`);
            return;
          }
          prev.count += 1;
          if (prev.count >= 2) {
            pendingRef.current = null;
            badScanRef.current.set(value, Date.now());
            setScanFeedback(`Kode "${value.slice(0, 24)}" tidak terdaftar. Terus scan...`);
          }
        },
        {
          onError: (cause) => {
            if (scanSessionRef.current !== session) return;
            setScanError(barcodeScannerErrorMessage(cause));
            stopCamera();
          },
        },
      );
      if (scanSessionRef.current !== session) {
        scanner.stop();
        return;
      }
      scannerRef.current = scanner;
      setCameraOn(true);
    } catch (cause) {
      if (scanSessionRef.current !== session) return;
      setScanError(barcodeScannerErrorMessage(cause));
      setCameraOn(false);
      setScanning(false);
      armedRef.current = false;
    } finally {
      scanStartingRef.current = false;
    }
  }

  function stopCamera() {
    scanSessionRef.current += 1;
    scannerRef.current?.stop();
    scannerRef.current = null;
    pendingRef.current = null;
    armedRef.current = false;
    setScanning(false);
    setCameraOn(false);
    setScanFeedback("Buka kamera dulu, lalu klik Scan.");
  }

  function armScan() {
    if (!cameraOn) return;
    unlockScanAudio();
    setScanError(null);
    pendingRef.current = null;
    lastScanRef.current = null;
    badScanRef.current.clear();
    armedRef.current = true;
    setScanning(true);
    setScanFeedback("Mencari barcode... dekatkan & tahan sampai jelas.");
  }

  function cancelScan() {
    armedRef.current = false;
    pendingRef.current = null;
    setScanning(false);
    setScanFeedback("Scan dibatalkan. Klik Scan untuk mencoba lagi.");
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) =>
      `${p.name} ${p.sku ?? ""} ${p.barcode ?? ""}`.toLowerCase().includes(q),
    );
  }, [products, search]);

  const barcodeMatches = useMemo(() => {
    const q = barcodeInput.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter((p) => {
        const name = p.name.toLowerCase();
        const sku = (p.sku ?? "").toLowerCase();
        const barcode = (p.barcode ?? "").toLowerCase();
        const id = p.id.toLowerCase();
        return (
          barcode.includes(q) ||
          sku.includes(q) ||
          name.includes(q) ||
          id.includes(q)
        );
      })
      .slice(0, 8);
  }, [barcodeInput, products]);

  const total = useMemo(
    () => cart.reduce((s, i) => s + i.price * i.qty, 0),
    [cart],
  );
  const itemCount = useMemo(() => cart.reduce((s, i) => s + i.qty, 0), [cart]);
  const change =
    paymentMethod === "cash" && cashReceived ? Number(cashReceived) - total : 0;

  function addToCart(product: Product) {
    setError(null);
    setCart((cur) => {
      const found = cur.find((c) => c.productId === product.id);
      if (found) {
        return cur.map((c) =>
          c.productId === product.id ? { ...c, qty: c.qty + 1 } : c,
        );
      }
      return [
        ...cur,
        {
          productId: product.id,
          name: product.name,
          price: Number(product.sale_price ?? 0),
          qty: 1,
        },
      ];
    });
  }

  function updateQty(productId: string, qty: number) {
    setCart((cur) => {
      if (qty <= 0) return cur.filter((c) => c.productId !== productId);
      return cur.map((c) => (c.productId === productId ? { ...c, qty } : c));
    });
  }

  function clearCart() {
    setCart([]);
    setCashReceived("");
    setCustomerName("");
    setOrderType("Dine In");
    try {
      window.sessionStorage.removeItem(PENDING_ORDER_STORAGE_KEY);
    } catch {
      // Abaikan bila sessionStorage tidak tersedia.
    }
  }

  async function saveOrder() {
    setError(null);
    setNotice(null);
    if (!branchId) {
      setError("Pilih cabang dulu.");
      return;
    }
    if (cart.length === 0) {
      setError("Keranjang masih kosong.");
      return;
    }

    setSaving(true);
    try {
      await apiSend("/sales", "POST", {
        branchId,
        receiptNumber: newReceiptNumber(),
        status: "draft",
        channel: "in_store",
        notes:
          [customerName.trim(), orderType].filter(Boolean).join(" · ") ||
          undefined,
        lines: cart.map((item) => ({
          productId: item.productId,
          quantity: item.qty,
          unitPrice: String(item.price),
        })),
        payments: [],
      });
      clearCart();
      setNotice(
        "Pesanan disimpan. Buka menu Pesanan untuk melanjutkan pembayaran.",
      );
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Gagal menyimpan pesanan.",
      );
    } finally {
      setSaving(false);
    }
  }

  function goToCheckout() {
    setError(null);
    setNotice(null);
    if (!branchId) {
      setError("Pilih cabang dulu.");
      return;
    }
    if (cart.length === 0) {
      setError("Keranjang masih kosong.");
      return;
    }

    const received =
      paymentMethod === "cash" && cashReceived ? Number(cashReceived) : total;
    if (!Number.isFinite(received) || received < 0) {
      setError("Uang diterima tidak valid.");
      return;
    }
    if (paymentMethod === "cash" && cashReceived && received < total) {
      setError("Uang diterima kurang dari total.");
      return;
    }

    const branch = branches.find((item) => item.id === branchId);
    const order: PendingOrder = {
      branchId,
      branchName: branch?.name ?? "-",
      branchAddress: branch?.address ?? undefined,
      branchPhone: branch?.phone ?? undefined,
      tenantName: tenantName || undefined,
      cashierName: cashierName || undefined,
      customerName: customerName.trim() || undefined,
      orderType,
      receiptNumber: newReceiptNumber(),
      items: cart.map((item) => ({
        productId: item.productId,
        name: item.name,
        price: item.price,
        qty: item.qty,
      })),
      subtotal: total,
      total,
      paymentMethod,
      cashReceived: paymentMethod === "cash" ? received : total,
      change: paymentMethod === "cash" ? Math.max(0, received - total) : 0,
      createdAt: new Date().toISOString(),
    };

    try {
      window.sessionStorage.setItem(
        PENDING_ORDER_STORAGE_KEY,
        JSON.stringify(order),
      );
    } catch {
      setError("Gagal menyimpan pesanan. Coba lagi.");
      return;
    }

    router.push("/checkout");
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
            POS
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Kasir
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Pilih produk, masukkan ke keranjang, lalu lanjutkan ke pembayaran.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-sm text-slate-600" htmlFor="pos-branch">
            Cabang
          </label>
          <select
            id="pos-branch"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            disabled={loading}
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
            {!branches.length ? (
              <option value="">(Tidak ada cabang)</option>
            ) : null}
          </select>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {error}
        </div>
      ) : null}
      {notice ? (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          {notice}
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[1.4fr_0.9fr]">
        <Card className="min-w-0">
          <CardHeader className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle>Produk</CardTitle>
              <span className="text-xs text-slate-500">
                {filtered.length} produk
              </span>
            </div>
            {barcodeEnabled ? (
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                    <ScanBarcode className="h-4 w-4 text-slate-500" />
                    Scan / cari barcode
                  </p>
                  {!cameraOn ? (
                    <button
                      type="button"
                      onClick={() => void startCamera()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Camera className="h-3.5 w-3.5" /> Buka kamera
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <StopCircle className="h-3.5 w-3.5" /> Matikan
                    </button>
                  )}
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    id="cashier-barcode-input"
                    autoComplete="off"
                    placeholder="Scan / ketik barcode, SKU, atau nama produk..."
                    value={barcodeInput}
                    onChange={(e) => {
                      setBarcodeInput(e.target.value);
                      setScanError(null);
                      setScanResult(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key !== "Enter") return;
                      e.preventDefault();
                      if (findScannedProduct(barcodeInput)) {
                        addByBarcode(barcodeInput);
                        return;
                      }
                      if (barcodeMatches.length === 1) {
                        const only = barcodeMatches[0];
                        addToCart(only);
                        setScanResult(only);
                        setNotice(`Ditambahkan: ${only.name}`);
                        setBarcodeInput("");
                        setScanError(null);
                        focusBarcodeInput();
                        return;
                      }
                      addByBarcode(barcodeInput);
                    }}
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => addByBarcode(barcodeInput)}
                    disabled={!barcodeInput.trim()}
                  >
                    Tambah
                  </Button>
                </div>
                {scanResult ? (
                  <div className="flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                    {scanResult.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={scanResult.image_url}
                        alt=""
                        className="h-10 w-10 shrink-0 rounded-md border border-emerald-200 bg-white object-cover"
                      />
                    ) : null}
                    <span className="min-w-0 flex-1 truncate break-anywhere">
                      ✓ {scanResult.name} langsung ditambahkan ke keranjang
                    </span>
                    <span className="shrink-0 font-semibold">
                      {formatCurrency(scanResult.sale_price ?? 0)}
                    </span>
                  </div>
                ) : null}
                {scanError ? (
                  <p className="text-xs text-rose-600">{scanError}</p>
                ) : null}
                {barcodeInput.trim() && barcodeMatches.length > 0 ? (
                  <div className="max-h-44 overflow-auto rounded-lg border border-slate-200 bg-white">
                    {barcodeMatches.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          addToCart(p);
                          setScanResult(p);
                          setNotice(`Ditambahkan: ${p.name}`);
                          setBarcodeInput("");
                          setScanError(null);
                          focusBarcodeInput();
                        }}
                        className="flex w-full items-center gap-3 border-b border-slate-100 px-3 py-2 text-left text-sm last:border-b-0 hover:bg-slate-50"
                      >
                        {p.image_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={p.image_url}
                            alt=""
                            className="h-10 w-10 shrink-0 rounded-md border border-slate-200 bg-white object-cover"
                          />
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-[10px] text-slate-400">
                            IMG
                          </div>
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium text-slate-900">
                            {p.name}
                          </span>
                          <span className="block truncate text-[11px] text-slate-500">
                            {p.barcode ? `Barcode: ${p.barcode} · ` : ""}
                            {p.sku ? `SKU: ${p.sku} · ` : ""}ID:{" "}
                            {p.id.slice(0, 8)}...
                          </span>
                        </span>
                        <span className="shrink-0 text-xs font-semibold text-brand-700">
                          {formatCurrency(p.sale_price ?? 0)}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : barcodeInput.trim() ? (
                  <p className="text-xs text-slate-500">
                    Tidak ada produk yang cocok. Tekan Enter untuk coba cocokkan
                    barcode/ID persis.
                  </p>
                ) : null}
                <div className={cameraOn ? "space-y-2" : "hidden"}>
                  <div className="mx-auto w-full max-w-[340px] overflow-hidden rounded-xl border border-slate-200 bg-slate-950">
                    <div className="relative">
                      <video
                        ref={videoRef}
                        className="aspect-[4/3] w-full object-cover"
                        muted
                        playsInline
                      />
                      <div className="pointer-events-none absolute inset-0">
                        {/* full-frame guide */}
                        <div className="absolute inset-3 rounded-lg border border-emerald-400/50">
                          <div className="absolute -left-px -top-px h-5 w-5 border-l-2 border-t-2 border-emerald-300" />
                          <div className="absolute -right-px -top-px h-5 w-5 border-r-2 border-t-2 border-emerald-300" />
                          <div className="absolute -bottom-px -left-px h-5 w-5 border-b-2 border-l-2 border-emerald-300" />
                          <div className="absolute -bottom-px -right-px h-5 w-5 border-b-2 border-r-2 border-emerald-300" />
                        </div>
                        {/* scanning line: full camera height */}
                        {scanning ? (
                          <div className="scan-laser absolute left-3 right-3 h-0.5 rounded-full bg-emerald-300/95 shadow-[0_0_12px_rgba(110,231,183,0.95)]" />
                        ) : (
                          <div className="absolute left-3 right-3 top-1/2 h-px -translate-y-1/2 bg-emerald-300/30" />
                        )}
                        <div className="absolute inset-x-0 top-2 flex justify-center">
                          <span className={`rounded-full px-2.5 py-1 text-[10px] font-medium backdrop-blur ${scanning ? "bg-emerald-600/80 text-white" : "bg-slate-950/60 text-white/90"}`}>
                            {scanning ? "Scanning..." : "Siap scan"}
                          </span>
                        </div>
                      </div>

                      {/* shutter-style scan button (center bottom) */}
                      <div className="absolute inset-x-0 bottom-3 flex items-center justify-center gap-4">
                        <button
                          type="button"
                          onClick={scanning ? cancelScan : armScan}
                          className={`pointer-events-auto inline-flex h-14 w-14 items-center justify-center rounded-full border-4 shadow-lg transition active:scale-95 ${scanning ? "border-amber-300 bg-amber-400 text-amber-950" : "border-white/90 bg-white/20 text-white backdrop-blur hover:bg-white/30"}`}
                          aria-label={scanning ? "Batal scan" : "Mulai scan"}
                          title={scanning ? "Batal scan" : "Scan"}
                        >
                          {scanning ? <StopCircle className="h-6 w-6" /> : <span className="h-9 w-9 rounded-full bg-white" />}
                        </button>
                      </div>
                    </div>
                  </div>
                  <p className={`text-center text-[10px] ${scanning ? "font-medium text-emerald-700" : "text-slate-500"}`}>
                    {scanFeedback}
                  </p>
                  <p className="text-center text-[10px] text-slate-400">
                    Tips: dekatkan barcode sampai jelas, cukup terang, lalu tekan tombol bulat untuk scan.
                  </p>
                </div>
              </div>
            ) : null}
            <Input
              placeholder="Cari nama / SKU / barcode produk..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-sm text-slate-500">Memuat produk...</p>
            ) : filtered.length === 0 ? (
              <p className="text-sm text-slate-500">Produk tidak ditemukan.</p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
                {filtered.map((product) => (
                  <div
                    key={product.id}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white p-3 shadow-sm transition-shadow hover:shadow-md"
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden rounded-xl bg-slate-100">
                      {product.image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={product.image_url}
                          alt={product.name}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          loading="lazy"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[11px] font-medium text-slate-400">
                          Tanpa gambar
                        </div>
                      )}
                    </div>

                    <div className="mt-3 flex flex-1 flex-col justify-between">
                      <div>
                        <h3 className="font-semibold text-slate-900 line-clamp-1">
                          {product.name}
                        </h3>
                        <p className="mt-1 text-xs text-slate-500 line-clamp-1">
                          Bahan premium & berkualitas
                        </p>
                      </div>
                      <div className="mt-4 flex items-center justify-between">
                        <p className="text-lg font-bold text-slate-900">
                          {formatCurrency(product.sale_price ?? 0)}
                        </p>

                        <Button
                          type="button"
                          onClick={() => addToCart(product)}
                          className="flex h-5 w-5 shrink-0 items-center justify-center rounded-xl p-0 shadow-sm transition hover:opacity-90 active:scale-95"
                          aria-label={`Tambah ${product.name}`}
                        >
                          <span className="text-2xl font-semibold leading-none pb-0.5">
                            +
                          </span>
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="h-fit xl:sticky xl:top-20">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle>Keranjang</CardTitle>
              <span className="text-xs text-slate-500">
                {formatNumber(itemCount)} item
              </span>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {cart.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">
                Keranjang kosong. Klik produk untuk menambah.
              </p>
            ) : (
              <div className="space-y-2">
                {cart.map((item) => (
                  <div
                    key={item.productId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 px-3 py-2"
                  >
                    <p className="min-w-0 flex-1 truncate font-medium text-slate-900">
                      {item.name}
                    </p>
                    <div className="inline-flex shrink-0 items-center rounded-lg border border-slate-200">
                      <button
                        type="button"
                        className="px-2.5 py-1 text-slate-700 hover:bg-slate-50"
                        onClick={() => updateQty(item.productId, item.qty - 1)}
                        aria-label={`Kurangi ${item.name}`}
                      >
                        -
                      </button>
                      <span className="min-w-8 px-1 text-center text-sm font-medium">
                        {item.qty}
                      </span>
                      <button
                        type="button"
                        className="px-2.5 py-1 text-slate-700 hover:bg-slate-50"
                        onClick={() => updateQty(item.productId, item.qty + 1)}
                        aria-label={`Tambah ${item.name}`}
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-3 border-t border-slate-200 pt-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600">Total</span>
                <span className="text-xl font-bold text-slate-900">
                  {formatCurrency(total)}
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
                <div className="space-y-2">
                  <label
                    className="text-sm font-medium text-slate-700"
                    htmlFor="pos-customer-name"
                  >
                    Nama pelanggan (opsional)
                  </label>
                  <Input
                    id="pos-customer-name"
                    placeholder="Contoh: Budi"
                    maxLength={80}
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <label
                    className="text-sm font-medium text-slate-700"
                    htmlFor="pos-order-type"
                  >
                    Tipe pesanan
                  </label>
                  <select
                    id="pos-order-type"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                    value={orderType}
                    onChange={(e) => setOrderType(e.target.value)}
                  >
                    <option value="Dine In">Dine In</option>
                    <option value="Take Away">Take Away</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <label
                  className="text-sm font-medium text-slate-700"
                  htmlFor="pos-payment-method"
                >
                  Metode bayar
                </label>
                <select
                  id="pos-payment-method"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                >
                  <option value="cash">Tunai</option>
                  <option value="e_wallet">E-Wallet / QRIS</option>
                  <option value="bank_transfer">Transfer bank</option>
                  <option value="card">Kartu (debit/kredit)</option>
                  <option value="other">Lainnya</option>
                </select>
                {paymentMethod === "e_wallet" ? (
                  <p className="text-xs leading-5 text-slate-500">
                    QRIS usaha akan ditampilkan di halaman pembayaran. Atur
                    gambarnya di Pengaturan → Preferensi.
                  </p>
                ) : null}
              </div>

              {paymentMethod === "cash" ? (
                <div className="space-y-2">
                  <label
                    className="text-sm font-medium text-slate-700"
                    htmlFor="pos-cash-received"
                  >
                    Uang diterima (opsional)
                  </label>
                  <Input
                    id="pos-cash-received"
                    type="number"
                    min="0"
                    step="1"
                    placeholder="Contoh: 50000"
                    value={cashReceived}
                    onChange={(e) => setCashReceived(e.target.value)}
                  />
                  {cashReceived ? (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-slate-600">Kembalian</span>
                      <span
                        className={
                          change < 0
                            ? "font-semibold text-rose-600"
                            : "font-semibold text-emerald-700"
                        }
                      >
                        {formatCurrency(Math.max(0, change))}
                      </span>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {/* LAYOUT TOMBOL YANG DIPERBAIKI */}
              <div className="flex flex-col gap-2 pt-2">
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={clearCart}
                    disabled={cart.length === 0 || saving}
                    className="shrink-0 px-3"
                    title="Kosongkan keranjang"
                    aria-label="Kosongkan keranjang"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    className="flex-1"
                    onClick={() => void saveOrder()}
                    disabled={cart.length === 0 || !branchId || saving}
                  >
                    {saving ? "Menyimpan..." : "Simpan pesanan"}
                  </Button>
                </div>

                <Button
                  type="button"
                  className="w-full text-base font-bold"
                  onClick={goToCheckout}
                  disabled={cart.length === 0 || !branchId || saving}
                >
                  Bayar
                </Button>
              </div>

              <p className="text-center text-[11px] leading-5 text-slate-500">
                Konfirmasi pembayaran dilakukan di halaman berikutnya sebelum
                transaksi disimpan.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
