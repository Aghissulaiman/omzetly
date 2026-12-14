/**
 * Teruskan IP klien asli ke backend agar rate limiter kredensial bekerja per
 * pengguna, bukan menumpuk semua percobaan pada IP server Next (BFF).
 */
export function forwardedFor(request: Request): Record<string, string> | undefined {
  const value =
    request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip") ?? "";
  // Ambil entri terakhir (paling dekat dengan server Next) agar header yang
  // dipalsukan klien di awal rantai tidak bisa menghindari rate limit.
  const entries = value
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  const ip = entries[entries.length - 1];
  return ip ? { "X-Forwarded-For": ip } : undefined;
}
