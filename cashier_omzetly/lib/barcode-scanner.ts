/**
 * Pemindai barcode kamera lintas browser.
 *
 * Browser modern (Chrome/Edge/Chrome Android) punya BarcodeDetector bawaan
 * sehingga tidak perlu library tambahan. Firefox dan Safari belum punya API
 * tersebut, jadi untuk browser itu kita memakai ZXing (@zxing/browser) yang
 * dimuat secara dinamis agar tidak membebani bundle awal.
 */

export type BarcodeDetection = {
  value: string;
  format?: string;
};

export type BarcodeScannerControls = {
  /** Hentikan kamera dan lepaskan semua resource. Aman dipanggil berulang. */
  stop: () => void;
  /** Mesin yang dipakai: API bawaan browser atau ZXing. */
  engine: "native" | "zxing";
};

export type BarcodeScannerReason =
  | "insecure-context"
  | "unsupported"
  | "permission"
  | "no-camera"
  | "camera-busy"
  | "unknown";

export class BarcodeScannerError extends Error {
  reason: BarcodeScannerReason;

  constructor(reason: BarcodeScannerReason, message: string) {
    super(message);
    this.name = "BarcodeScannerError";
    this.reason = reason;
  }
}

/** Jeda minimum sebelum kode yang sama dilaporkan lagi (ms). */
const SAME_CODE_COOLDOWN = 2000;
/** Jeda antar percobaan deteksi pada loop native (ms). */
const SCAN_INTERVAL = 80;

const NATIVE_FORMATS = [
  "code_128",
  "code_39",
  "code_93",
  "codabar",
  "ean_13",
  "ean_8",
  "itf",
  "upc_a",
  "upc_e",
  "qr_code",
  "data_matrix",
  "pdf417",
  "aztec",
];

type NativeDetectedBarcode = {
  rawValue?: string;
  format?: string;
};

type NativeBarcodeDetector = {
  detect: (source: CanvasImageSource) => Promise<NativeDetectedBarcode[]>;
};

type NativeBarcodeDetectorCtor = {
  new (options?: { formats?: string[] }): NativeBarcodeDetector;
  getSupportedFormats?: () => Promise<string[]>;
};

function getNativeDetectorCtor(): NativeBarcodeDetectorCtor | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as unknown as { BarcodeDetector?: NativeBarcodeDetectorCtor })
    .BarcodeDetector;
}

async function createNativeDetector(): Promise<NativeBarcodeDetector | null> {
  const Ctor = getNativeDetectorCtor();
  if (!Ctor) return null;

  let supported: string[] = [];
  try {
    supported = (await Ctor.getSupportedFormats?.()) ?? [];
  } catch {
    supported = [];
  }

  const formats = supported.length
    ? NATIVE_FORMATS.filter((format) => supported.includes(format))
    : NATIVE_FORMATS;

  // Coba daftar format yang didukung dulu, lalu tanpa opsi sebagai fallback.
  if (formats.length) {
    try {
      return new Ctor({ formats });
    } catch {
      // lanjut ke percobaan berikutnya
    }
  }
  try {
    return new Ctor();
  } catch {
    return null;
  }
}

function classifyCameraError(error: unknown): BarcodeScannerError {
  if (error instanceof BarcodeScannerError) return error;
  const name = error instanceof DOMException ? error.name : "";
  switch (name) {
    case "NotAllowedError":
    case "SecurityError":
      return new BarcodeScannerError(
        "permission",
        "Akses kamera ditolak. Izinkan kamera di pengaturan browser lalu coba lagi.",
      );
    case "NotFoundError":
    case "DevicesNotFoundError":
      return new BarcodeScannerError(
        "no-camera",
        "Kamera tidak ditemukan di perangkat ini. Gunakan input barcode manual atau scanner USB.",
      );
    case "NotReadableError":
    case "TrackStartError":
      return new BarcodeScannerError(
        "camera-busy",
        "Kamera sedang dipakai aplikasi lain. Tutup aplikasi tersebut lalu coba lagi.",
      );
    case "OverconstrainedError":
      return new BarcodeScannerError(
        "no-camera",
        "Kamera yang cocok tidak tersedia. Gunakan input barcode manual atau scanner USB.",
      );
    default:
      return new BarcodeScannerError(
        "unknown",
        "Tidak bisa mengakses kamera. Aktifkan izin kamera atau gunakan input manual.",
      );
  }
}

async function openCameraStream(): Promise<MediaStream> {
  if (typeof window !== "undefined" && window.isSecureContext === false) {
    throw new BarcodeScannerError(
      "insecure-context",
      "Kamera hanya bisa dipakai lewat HTTPS atau localhost (aturan keamanan browser). Solusi: buka aplikasi pakai HTTPS/domain SSL, atau gunakan kolom input barcode manual / scanner USB.",
    );
  }
  const mediaDevices =
    typeof navigator !== "undefined" ? navigator.mediaDevices : undefined;
  if (!mediaDevices?.getUserMedia) {
    throw new BarcodeScannerError(
      "unsupported",
      "Browser ini tidak mendukung akses kamera. Gunakan input barcode manual atau scanner USB.",
    );
  }
  try {
    return await mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: "environment" },
        width: { ideal: 1280 },
        height: { ideal: 720 },
        // @ts-expect-error - focusMode is supported on some mobile browsers
        advanced: [{ focusMode: "continuous" }],
      },
      audio: false,
    });
  } catch (error) {
    // fallback to simpler constraints
    try {
      return await mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
    } catch {
      throw classifyCameraError(error);
    }
  }
}

function createDetectorEmitter(onDetect: (detection: BarcodeDetection) => void) {
  const lastEmitted = new Map<string, number>();
  return (value: string, format?: string) => {
    const clean = value.trim();
    if (!clean) return;
    const now = Date.now();
    const last = lastEmitted.get(clean);
    if (last !== undefined && now - last < SAME_CODE_COOLDOWN) return;
    lastEmitted.set(clean, now);
    onDetect({ value: clean, format });
  };
}

async function startNativeScanner(
  video: HTMLVideoElement,
  detector: NativeBarcodeDetector,
  emit: (value: string, format?: string) => void,
): Promise<BarcodeScannerControls> {
  const stream = await openCameraStream();
  video.srcObject = stream;
  video.muted = true;
  try {
    await video.play();
  } catch {
    // Autoplay kadang ditolak; frame tetap diproses selama video punya data.
  }

  let stopped = false;
  let timer: number | null = null;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    if (timer !== null) {
      window.clearTimeout(timer);
      timer = null;
    }
    stream.getTracks().forEach((track) => track.stop());
    if (video.srcObject === stream) video.srcObject = null;
  };

  const tick = async () => {
    if (stopped) return;
    const startedAt = Date.now();
    try {
      if (video.readyState >= 2) {
        const results = await detector.detect(video);
        for (const result of results) {
          if (result.rawValue) emit(result.rawValue, result.format);
        }
      }
    } catch {
      // Frame belum siap atau format tidak terbaca: coba lagi di frame berikut.
    }
    if (stopped) return;
    const elapsed = Date.now() - startedAt;
    timer = window.setTimeout(() => void tick(), Math.max(60, SCAN_INTERVAL - elapsed));
  };

  timer = window.setTimeout(() => void tick(), SCAN_INTERVAL);

  return { stop, engine: "native" };
}

async function waitForVideoReady(
  video: HTMLVideoElement,
  timeout = 5000,
): Promise<void> {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeout) {
    if (video.readyState >= 2 && video.videoWidth > 0) return;
    await new Promise((resolve) => window.setTimeout(resolve, 50));
  }
}

async function startZxingScanner(
  video: HTMLVideoElement,
  emit: (value: string, format?: string) => void,
  onError?: (error: unknown) => void,
): Promise<BarcodeScannerControls> {
  const [
    { BrowserMultiFormatReader },
    { BarcodeFormat, DecodeHintType, ChecksumException, FormatException, NotFoundException },
  ] = await Promise.all([
    import("@zxing/browser"),
    import("@zxing/library"),
  ]);

  const hints = new Map();
  // Batasi ke format barcode yang umum dipakai POS agar deteksi lebih cepat & akurat.
  hints.set(DecodeHintType.POSSIBLE_FORMATS, [
    BarcodeFormat.EAN_13,
    BarcodeFormat.EAN_8,
    BarcodeFormat.CODE_128,
    BarcodeFormat.CODE_39,
    BarcodeFormat.CODE_93,
    BarcodeFormat.UPC_A,
    BarcodeFormat.UPC_E,
    BarcodeFormat.ITF,
    BarcodeFormat.CODABAR,
    BarcodeFormat.QR_CODE,
  ]);
  hints.set(DecodeHintType.TRY_HARDER, true);

  const reader = new BrowserMultiFormatReader(hints, {
    delayBetweenScanAttempts: SCAN_INTERVAL,
    delayBetweenScanSuccess: 500,
    tryPlayVideoTimeout: 8000,
  });

  // Buka kamera dan pastikan video benar-benar memutar frame sebelum ZXing
  // mulai menggambar ke canvas. Tanpa ini, drawImage() bisa gagal dan loop
  // scan berhenti diam-diam.
  const stream = await openCameraStream();
  video.srcObject = stream;
  video.muted = true;
  try {
    await video.play();
  } catch {
    // Sebagian browser menolak play() otomatis; cek kesiapan frame di bawah.
  }
  await waitForVideoReady(video);

  let stopped = false;
  let controls: { stop: () => void } | null = null;
  let pendingStop = false;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    if (controls) {
      controls.stop();
      controls = null;
    } else {
      pendingStop = true;
    }
  };

  let decodePromise: Promise<{ stop: () => void }>;
  try {
    decodePromise = reader.decodeFromStream(stream, video, (result, error) => {
      if (result) {
        const format = BarcodeFormat[result.getBarcodeFormat()];
        emit(result.getText(), format ? String(format).toLowerCase() : undefined);
        return;
      }
      if (!error) return;
      // NotFound/Checksum/Format adalah kondisi normal saat frame belum
      // terbaca; error lain berarti scanner berhenti dan perlu dilaporkan.
      if (
        error instanceof NotFoundException ||
        error instanceof ChecksumException ||
        error instanceof FormatException
      ) {
        return;
      }
      onError?.(error);
      stop();
    });
  } catch (error) {
    stream.getTracks().forEach((track) => track.stop());
    if (video.srcObject === stream) video.srcObject = null;
    throw classifyCameraError(error);
  }

  try {
    controls = await decodePromise;
  } catch (error) {
    stopped = true;
    stream.getTracks().forEach((track) => track.stop());
    if (video.srcObject === stream) video.srcObject = null;
    throw classifyCameraError(error);
  }

  // stop() dipanggil saat kamera masih dibuka.
  if (pendingStop || stopped) {
    controls.stop();
    controls = null;
    stopped = true;
  }

  return { stop, engine: "zxing" };
}

export type BarcodeScannerOptions = {
  /** Dipanggil bila scanner berhenti karena masalah tak terduga. */
  onError?: (error: unknown) => void;
};

/**
 * Mulai memindai barcode lewat kamera pada elemen <video> yang diberikan.
 * Otomatis memilih BarcodeDetector bawaan browser atau ZXing sebagai fallback.
 */
export async function startBarcodeScanner(
  video: HTMLVideoElement,
  onDetect: (detection: BarcodeDetection) => void,
  options: BarcodeScannerOptions = {},
): Promise<BarcodeScannerControls> {
  const emit = createDetectorEmitter(onDetect);
  const nativeDetector = await createNativeDetector();

  if (nativeDetector) {
    try {
      return await startNativeScanner(video, nativeDetector, emit);
    } catch (error) {
      // Bila kamera gagal dibuka lewat jalur native, tetap coba ZXing
      // kecuali errornya memang soal izin/perangkat.
      if (
        error instanceof BarcodeScannerError &&
        (error.reason === "permission" ||
          error.reason === "no-camera" ||
          error.reason === "camera-busy" ||
          error.reason === "insecure-context" ||
          error.reason === "unsupported")
      ) {
        throw error;
      }
    }
  }

  try {
    return await startZxingScanner(video, emit, options.onError);
  } catch (error) {
    throw classifyCameraError(error);
  }
}

/** Pesan ramah pengguna untuk error scanner. */
export function barcodeScannerErrorMessage(error: unknown): string {
  if (error instanceof BarcodeScannerError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return "Tidak bisa memulai scan kamera. Gunakan input barcode manual atau scanner USB.";
}

let scanAudioCtx: AudioContext | null = null;

function getScanAudioCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!scanAudioCtx || scanAudioCtx.state === "closed") {
    scanAudioCtx = new Ctx();
  }
  if (scanAudioCtx.state === "suspended") {
    void scanAudioCtx.resume().catch(() => {});
  }
  return scanAudioCtx;
}

/** Panggil saat gesture user (klik tombol Scan) agar audio tidak diblokir browser. */
export function unlockScanAudio(): void {
  try {
    getScanAudioCtx();
  } catch {
    // ignore
  }
}

/** Bunyi sukses saat barcode berhasil terbaca. */
export function playScanSuccessSound(): void {
  try {
    const ctx = getScanAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime + 0.01;

    const tone = (
      freq: number,
      start: number,
      dur: number,
      volume: number,
      type: OscillatorType = "sine",
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + start);
      gain.gain.setValueAtTime(0.0001, now + start);
      gain.gain.exponentialRampToValueAtTime(volume, now + start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.03);
    };

    // "ding-ding" cashier beep
    tone(1174.66, 0, 0.16, 0.16, "sine");      // D6
    tone(1760, 0.13, 0.32, 0.14, "sine");       // A6
    tone(2349.32, 0.13, 0.24, 0.05, "sine");    // shimmer
  } catch {
    // ignore audio errors
  }
}
