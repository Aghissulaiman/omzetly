"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Camera, Keyboard, ScanLine, Search, StopCircle } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input } from "@/components/ui";
import { BarcodeSvg } from "@/components/ui/barcode";

type ScanResult = { value: string; format?: string; at: string };

export default function BarcodeScanPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const detectorRef = useRef<any>(null);

  const [supported, setSupported] = useState<boolean | null>(null);
  const [scanning, setScanning] = useState(false);
  const [manual, setManual] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<ScanResult[]>([]);

  useEffect(() => {
    const ok = typeof window !== "undefined" && "BarcodeDetector" in window;
    setSupported(ok);
    if (ok) {
      try {
        // @ts-ignore - BarcodeDetector is not in all TS libs
        detectorRef.current = new window.BarcodeDetector({
          formats: ["code_128", "code_39", "ean_13", "ean_8", "qr_code", "upc_a", "upc_e"],
        });
      } catch {
        setSupported(false);
      }
    }
    return () => stopScan();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function pushResult(value: string, format?: string) {
    const clean = value.trim();
    if (!clean) return;
    setResults((prev) => {
      if (prev[0]?.value === clean) return prev;
      return [{ value: clean, format, at: new Date().toLocaleTimeString("id-ID") }, ...prev].slice(0, 10);
    });
    setManual(clean);
  }

  async function startScan() {
    setError(null);
    if (!("BarcodeDetector" in window)) {
      setSupported(false);
      setError("Browser tidak mendukung BarcodeDetector. Gunakan input manual di bawah.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setScanning(true);

      const tick = async () => {
        if (!videoRef.current || !detectorRef.current || !streamRef.current) return;
        try {
          const barcodes = await detectorRef.current.detect(videoRef.current);
          if (barcodes && barcodes.length > 0) {
            const b = barcodes[0];
            if (b.rawValue) pushResult(b.rawValue, b.format);
          }
        } catch {
          // ignore frame errors
        }
        rafRef.current = requestAnimationFrame(() => void tick());
      };
      rafRef.current = requestAnimationFrame(() => void tick());
    } catch (e) {
      setError("Tidak bisa mengakses kamera. Pastikan izin kamera diaktifkan, atau gunakan input manual.");
      setScanning(false);
    }
  }

  function stopScan() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setScanning(false);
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
            <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-950">
              <video ref={videoRef} className="aspect-video w-full object-cover" muted playsInline />
              {!scanning ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/75 px-6 text-center">
                  <ScanLine className="h-8 w-8 text-white/80" />
                  <p className="text-sm font-medium text-white">Kamera belum aktif</p>
                  <p className="text-xs text-white/70">
                    {supported === false
                      ? "Browser ini mungkin tidak mendukung scan otomatis. Gunakan input manual."
                      : "Klik mulai scan untuk mengaktifkan kamera."}
                  </p>
                </div>
              ) : (
                <div className="pointer-events-none absolute inset-x-0 top-0 h-full">
                  <div className="absolute inset-x-[15%] top-1/2 h-28 -translate-y-1/2 rounded-xl border-2 border-emerald-400/80 shadow-[0_0_0_9999px_rgba(2,6,23,0.25)]" />
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {!scanning ? (
                <Button type="button" onClick={() => void startScan()}>
                  <Camera className="h-4 w-4" /> Mulai scan
                </Button>
              ) : (
                <Button type="button" variant="secondary" onClick={stopScan}>
                  <StopCircle className="h-4 w-4" /> Hentikan
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setManual("");
                  setError(null);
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
                  onClick={() => pushResult(manual)}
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
                    <li key={`${r.value}-${r.at}-${i}`} className="flex items-start justify-between gap-3 rounded-lg border border-slate-100 px-3 py-2">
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
