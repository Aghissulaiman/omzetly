"use client";

import {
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
  startBarcodeScanner,
  type BarcodeScannerControls,
} from "@/lib/barcode-scanner";
import { getCashierBarcodeEnabled } from "@/lib/cashier-settings";
import { PENDING_ORDER_STORAGE_KEY, type PendingOrder } from "@/lib/checkout";
import { formatCurrency, formatNumber } from "@/lib/format";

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
  const [scanning, setScanning] = useState(false);
  const restoreHandled = useRef(false);
  const quickAddHandled = useRef(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const scannerRef = useRef<BarcodeScannerControls | null>(null);
  const scanSessionRef = useRef(0);
  const scanStartingRef = useRef(false);
  const lastScanRef = useRef<{ value: string; at: number } | null>(null);
  const productsRef = useRef<Product[]>([]);
  const addByBarcodeRef = useRef<(code: string) => void>(() => {});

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
        apiGet<Product[]>("/products?limit=100&sort=name&order=asc"),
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

      // Pulihkan pesanan yang belum dibayar saat kasir kembali ke POS.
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
    const list =
      productsRef.current.length > 0 ? productsRef.current : products;
    const exact = list.find((p) => {
      const sku = (p.sku ?? "").trim().toLowerCase();
      const barcode = (p.barcode ?? "").trim().toLowerCase();
      return barcode === normalized || sku === normalized;
    });
    if (exact) return exact;
    return list.find((p) => {
      const id = p.id.toLowerCase();
      return id === normalized || id.startsWith(normalized);
    });
  }

  function addByBarcode(codeRaw: string, options: { focus?: boolean } = {}) {
    const code = codeRaw.trim();
    if (!code) return;
    const now = Date.now();
    if (
      lastScanRef.current &&
      lastScanRef.current.value === code &&
      now - lastScanRef.current.at < 1500
    ) {
      return;
    }
    lastScanRef.current = { value: code, at: now };
    const shouldFocus = options.focus !== false;
    const product = findScannedProduct(code);
    if (!product) {
      setScanResult(null);
      setScanError(`Produk dengan barcode "${code}" tidak ditemukan.`);
      if (shouldFocus) focusBarcodeInput();
      return;
    }
    addToCart(product);
    setScanResult(product);
    setNotice(`Ditambahkan: ${product.name}`);
    setScanError(null);
    setBarcodeInput("");
    if (shouldFocus) focusBarcodeInput();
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

  async function startScan() {
    setScanError(null);
    if (scannerRef.current || scanStartingRef.current) return;
    const video = videoRef.current;
    if (!video) {
      setScanError("Kamera belum siap. Coba lagi sebentar.");
      return;
    }
    scanStartingRef.current = true;
    const session = ++scanSessionRef.current;
    setScanning(true);
    try {
      const scanner = await startBarcodeScanner(
        video,
        (detection) => {
          addByBarcode(detection.value, { focus: false });
        },
        {
          onError: (cause) => {
            if (scanSessionRef.current !== session) return;
            setScanError(barcodeScannerErrorMessage(cause));
            stopScan();
          },
        },
      );
      if (scanSessionRef.current !== session) {
        scanner.stop();
        return;
      }
      scannerRef.current = scanner;
    } catch (cause) {
      if (scanSessionRef.current !== session) return;
      setScanError(barcodeScannerErrorMessage(cause));
      setScanning(false);
    } finally {
      scanStartingRef.current = false;
    }
  }

  function stopScan() {
    scanSessionRef.current += 1;
    scannerRef.current?.stop();
    scannerRef.current = null;
    setScanning(false);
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
            <div className="flex items-center justify-between gap-3">
              <CardTitle>Produk</CardTitle>
              <span className="text-xs text-slate-500">
                {filtered.length} produk
              </span>
            </div>
            {barcodeEnabled ? (
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                    <ScanBarcode className="h-4 w-4 text-slate-500" />
                    Scan / cari barcode
                  </p>
                  {!scanning ? (
                    <button
                      type="button"
                      onClick={() => void startScan()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Camera className="h-3.5 w-3.5" /> Kamera
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={stopScan}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <StopCircle className="h-3.5 w-3.5" /> Stop
                    </button>
                  )}
                </div>
                <div className="flex gap-2">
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
                    <span className="min-w-0 flex-1 truncate">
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
                <div
                  className={
                    scanning
                      ? "overflow-hidden rounded-lg border border-slate-200 bg-slate-950"
                      : "hidden"
                  }
                >
                  <video
                    ref={videoRef}
                    className="aspect-video w-full object-cover"
                    muted
                    playsInline
                  />
                  <p className="px-2 py-1 text-center text-[10px] text-slate-300">
                    Arahkan kamera ke barcode produk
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
            <div className="flex items-center justify-between gap-3">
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
              <div className="space-y-3">
                {cart.map((item) => (
                  <div
                    key={item.productId}
                    className="rounded-xl border border-slate-200 p-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900">
                          {item.name}
                        </p>
                        <p className="text-sm text-slate-500">
                          {formatCurrency(item.price)}
                        </p>
                      </div>
                      <button
                        type="button"
                        className="text-xs text-rose-600 hover:underline"
                        onClick={() => updateQty(item.productId, 0)}
                      >
                        Hapus
                      </button>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-3">
                      <div className="inline-flex items-center rounded-lg border border-slate-200">
                        <button
                          type="button"
                          className="px-3 py-1.5 text-slate-700 hover:bg-slate-50"
                          onClick={() =>
                            updateQty(item.productId, item.qty - 1)
                          }
                        >
                          -
                        </button>
                        <span className="min-w-10 px-2 text-center text-sm font-medium">
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          className="px-3 py-1.5 text-slate-700 hover:bg-slate-50"
                          onClick={() =>
                            updateQty(item.productId, item.qty + 1)
                          }
                        >
                          +
                        </button>
                      </div>
                      <p className="font-semibold text-slate-900">
                        {formatCurrency(item.price * item.qty)}
                      </p>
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
