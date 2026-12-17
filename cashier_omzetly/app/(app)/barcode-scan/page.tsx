"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Camera, Keyboard, MonitorSmartphone, ScanLine, Search, StopCircle, X } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input } from "@/components/ui";
import { BarcodeSvg } from "@/components/ui/barcode";
import {
  barcodeScannerErrorMessage,
  playScanSuccessSound,
  startBarcodeScanner,
  unlockScanAudio,
  type BarcodeScannerControls,
} from "@/lib/barcode-scanner";

type ScanResult = { value: string; format?: string; at: string };

function useIsDesktopDevice() {
  const [isDesktop, setIsDesktop] = useState(false);
  useEffect(() => {
    const check = () => {
      const coarse = window.matchMedia?.("(pointer: coarse)").matches;
      const uaMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
      setIsDesktop(!(coarse || uaMobile));
    };
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);
  return isDesktop;
}

export default function BarcodeScanPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const scannerRef = useRef<BarcodeScannerControls | null>(null);
  const scanSessionRef = useRef(0);
  const scanStartingRef = useRef(false);
  const lastAcceptedRef = useRef<{ value: string; at: number } | null>(null);
  const pendingRef = useRef<{ value: string; count: number; format?: string } | null>(null);
  const armedRef = useRef(false);

  const isDesktop = useIsDesktopDevice();
  const [showDesktopHint, setShowDesktopHint] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [scanning, setScanning] = useState(false); // armed/detecting
  const [manual, setManual] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<ScanResult[]>([]);
  const [scanFeedback, setScanFeedback] = useState<string>("Buka kamera dulu, lalu klik Scan.");

  useEffect(() => {
    if (isDesktop) setShowDesktopHint(true);
  }, [isDesktop]);

  useEffect(() => {
    return () => stopCamera();
  }, []);

  function commitResult(value: string, format?: string) {
    const clean = value.trim();
    if (!clean) return;
    const now = Date.now();
    const last = lastAcceptedRef.current;
    if (last && last.value === clean && now - last.at < 2500) return;
    lastAcceptedRef.current = { value: clean, at: now };
    pendingRef.current = null;
    setResults((prev) => [{ value: clean, format, at: new Date().toLocaleTimeString("id-ID") }, ...prev].slice(0, 10));
    setManual(clean);
    setScanFeedback(`Barcode terbaca: ${clean}`);
    // stop detection after a successful scan (camera stays on)
    armedRef.current = false;
    setScanning(false);
    playScanSuccessSound();
    try {
      if (navigator.vibrate) navigator.vibrate([40, 30, 60]);
    } catch {}
  }

  function handleDetection(value: string, format?: string) {
    if (!armedRef.current) return; // only read when user clicked Scan
    const clean = value.trim();
    if (!clean || clean.length < 4) return;
    const prev = pendingRef.current;
    // Need 2 consistent reads for accuracy (reduces random misreads)
    if (!prev || prev.value !== clean) {
      pendingRef.current = { value: clean, count: 1, format };
      setScanFeedback(`Mendeteksi: ${clean.slice(0, 22)}... tahan posisi.`);
      return;
    }
    prev.count += 1;
    prev.format = format ?? prev.format;
    if (prev.count >= 2) {
      commitResult(clean, format ?? "kamera");
    }
  }

  async function startCamera() {
    setError(null);
    if (scannerRef.current || scanStartingRef.current) return;
    const video = videoRef.current;
    if (!video) {
      setError("Kamera belum siap. Coba lagi sebentar.");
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
          handleDetection(detection.value, detection.format ?? "kamera");
        },
        {
          onError: (cause) => {
            if (scanSessionRef.current !== session) return;
            setError(barcodeScannerErrorMessage(cause));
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
      setError(barcodeScannerErrorMessage(cause));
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
    setError(null);
    pendingRef.current = null;
    lastAcceptedRef.current = null;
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

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">Kasir</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Scan barcode</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">
          Scan barcode produk menggunakan kamera, atau masukkan kode secara manual. Barcode produk dihasilkan berdasarkan ID/SKU produk.
        </p>
      </div>

      {error ? (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Camera className="h-4 w-4 text-slate-500" />
              Kamera scanner
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {showDesktopHint ? (
              <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-amber-900">
                <div className="flex items-start gap-2">
                  <MonitorSmartphone className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  <div>
                    <p className="text-xs font-semibold">Disarankan scan di HP / device mobile</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-amber-800">
                      Kamera belakang di HP biasanya lebih cepat dan akurat untuk barcode. Anda tetap bisa lanjut scan di laptop.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDesktopHint(false)}
                  className="rounded p-1 text-amber-700 hover:bg-amber-100"
                  aria-label="Tutup saran"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : null}

            <div className="mx-auto w-full max-w-[340px] sm:max-w-[420px]">
              <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-950">
                <video ref={videoRef} className="aspect-[4/3] w-full object-cover" muted playsInline />
                {!cameraOn ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/75 px-5 text-center">
                    <Camera className="h-8 w-8 text-white/80" />
                    <p className="text-sm font-medium text-white">Kamera belum aktif</p>
                    <p className="text-xs text-white/70">
                      Klik <span className="font-semibold text-white">Buka kamera</span>, lalu tekan tombol bulat untuk scan.
                    </p>
                  </div>
                ) : (
                  <div className="pointer-events-none absolute inset-0">
                    <div className="absolute inset-3 rounded-lg border border-emerald-400/50">
                      <div className="absolute -left-px -top-px h-5 w-5 border-l-2 border-t-2 border-emerald-300" />
                      <div className="absolute -right-px -top-px h-5 w-5 border-r-2 border-t-2 border-emerald-300" />
                      <div className="absolute -bottom-px -left-px h-5 w-5 border-b-2 border-l-2 border-emerald-300" />
                      <div className="absolute -bottom-px -right-px h-5 w-5 border-b-2 border-r-2 border-emerald-300" />
                    </div>
                    {scanning ? (
                      <div className="scan-laser absolute left-3 right-3 h-0.5 rounded-full bg-emerald-300/95 shadow-[0_0_12px_rgba(110,231,183,0.95)]" />
                    ) : (
                      <div className="absolute left-3 right-3 top-1/2 h-px -translate-y-1/2 bg-emerald-300/30" />
                    )}
                    <div className="absolute inset-x-0 top-2.5 flex justify-center">
                      <span className={`rounded-full px-3 py-1 text-[10px] font-medium backdrop-blur ${scanning ? "bg-emerald-600/80 text-white" : "bg-slate-950/65 text-white/90"}`}>
                        {scanFeedback}
                      </span>
                    </div>
                  </div>
                )}

                {cameraOn ? (
                  <div className="absolute inset-x-0 bottom-3 flex items-center justify-center gap-4">
                    <button
                      type="button"
                      onClick={scanning ? cancelScan : armScan}
                      className={`inline-flex h-16 w-16 items-center justify-center rounded-full border-4 shadow-lg transition active:scale-95 ${scanning ? "border-amber-300 bg-amber-400 text-amber-950" : "border-white/90 bg-white/20 text-white backdrop-blur hover:bg-white/30"}`}
                      aria-label={scanning ? "Batal scan" : "Mulai scan"}
                      title={scanning ? "Batal scan" : "Scan"}
                    >
                      {scanning ? <StopCircle className="h-7 w-7" /> : <span className="h-10 w-10 rounded-full bg-white" />}
                    </button>
                  </div>
                ) : null}
              </div>
              <p className="mt-2 text-center text-[11px] text-slate-500">
                Tekan tombol bulat di bawah tengah (seperti jepret kamera) untuk mulai scan. Garis bergerak penuh atas-bawah.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              {!cameraOn ? (
                <Button type="button" onClick={() => void startCamera()}>
                  <Camera className="h-4 w-4" /> Buka kamera
                </Button>
              ) : (
                <Button type="button" variant="secondary" onClick={stopCamera}>
                  Matikan kamera
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setManual("");
                  setError(null);
                  pendingRef.current = null;
                }}
              >
                Bersihkan
              </Button>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <label className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-700">
                <Keyboard className="h-4 w-4 text-slate-500" /> Input manual / hasil scan
              </label>
              <div className="flex gap-2">
                <Input
                  value={manual}
                  onChange={(e) => setManual(e.target.value)}
                  placeholder="Masukkan ID produk / SKU / kode barcode"
                />
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => commitResult(manual, "manual")}
                  disabled={!manual.trim()}
                >
                  Simpan
                </Button>
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Tip: Anda juga bisa pakai scanner barcode USB (mode keyboard wedge) langsung ke input ini.
              </p>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Hasil</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {manual.trim() ? (
                <div className="space-y-3">
                  <div className="rounded-xl border border-slate-200 bg-white p-3">
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Kode terbaca</p>
                    <p className="mt-1 break-all font-mono text-sm font-semibold text-slate-900">{manual.trim()}</p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-3">
                    <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">Preview barcode</p>
                    <BarcodeSvg value={manual.trim().slice(0, 48)} height={56} />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/products`}
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Search className="h-4 w-4" /> Buka katalog produk
                    </Link>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-slate-500">Belum ada hasil scan. Hasil akan muncul di sini.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Riwayat scan</CardTitle>
            </CardHeader>
            <CardContent>
              {results.length === 0 ? (
                <p className="text-sm text-slate-500">Belum ada riwayat.</p>
              ) : (
                <ul className="space-y-2">
                  {results.map((r, i) => (
                    <li key={`${r.value}-${r.at}-${i}`} className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-slate-100 px-3 py-2">
                      <div className="min-w-0">
                        <p className="break-all font-mono text-xs font-medium text-slate-800">{r.value}</p>
                        <p className="mt-0.5 text-[11px] text-slate-400">{r.format ?? "manual"} · {r.at}</p>
                      </div>
                      <button
                        type="button"
                        className="shrink-0 text-xs font-medium text-brand-600 hover:text-brand-700"
                        onClick={() => setManual(r.value)}
                      >
                        Pakai
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
