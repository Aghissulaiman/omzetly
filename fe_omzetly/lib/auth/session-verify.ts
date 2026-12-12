import { BACKEND_API_URL } from "@/lib/env";
import type { Session } from "@/lib/auth/session-cookie";

export type SessionVerification = "valid" | "invalid" | "unavailable";

/**
 * Verifikasi authoritative sesi admin ke backend.
 *
 * - `invalid`: backend menolak token (401/403) — sesi harus dihapus.
 * - `unavailable`: backend tidak bisa dihubungi / belum punya endpoint `/me`
 *   (404/5xx). Pemanggil harus fail-closed: jangan render UI admin sebelum
 *   sesi benar-benar terbukti valid.
 */
export async function verifyPlatformSession(
  session: Session,
): Promise<SessionVerification> {
  try {
    const response = await fetch(`${BACKEND_API_URL}/platform/auth/me`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${session.accessToken}`,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(4_000),
    });

    if (response.status === 401 || response.status === 403) {
      return "invalid";
    }

    if (!response.ok) {
      return "unavailable";
    }

    const payload = (await response.json().catch(() => null)) as {
      success?: boolean;
      data?: { id?: string };
    } | null;

    if (!payload?.success || !payload.data?.id) {
      return "unavailable";
    }

    return "valid";
  } catch {
    return "unavailable";
  }
}
