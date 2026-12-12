/**
 * Session cookie primitives that are safe to use from both the proxy and
 * server components. This module intentionally does not import `next/headers`
 * so the proxy bundle stays free of request-scoped APIs.
 */

/**
 * Admin console memakai nama cookie sendiri supaya sesi tenant dari aplikasi
 * kasir (cookie `omzetly_session`) tidak pernah dianggap sebagai sesi admin.
 * Cookie di localhost dibagi antar-port, jadi nama yang sama membuat kedua
 * aplikasi saling menimpa sesi dan memicu redirect bolak-balik.
 */
export const SESSION_COOKIE = "omzetly_admin_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7;

/** Toleransi clock skew sebelum token akses dianggap kedaluwarsa. */
const EXPIRY_SKEW_SECONDS = 30;

export type SessionUser = {
  id: string;
  email: string;
  displayName: string;
  role: string;
  tenantId: string;
  tenantName: string;
  scope?: "tenant" | "platform";
  platformRole?: string;
};

export type SessionTenant = {
  tenantId: string;
  tenantName: string;
  role: string;
};

export type Session = {
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
  user: SessionUser;
  tenants: SessionTenant[];
};

type JwtPayload = {
  exp?: number;
  scope?: string;
  tid?: string;
  role?: string;
  sub?: string;
  type?: string;
};

function decodeBase64Url(segment: string): string | null {
  try {
    const base64 = segment.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(
      base64.length + ((4 - (base64.length % 4)) % 4),
      "=",
    );
    return atob(padded);
  } catch {
    return null;
  }
}

/**
 * Membaca payload JWT tanpa memverifikasi tanda tangan. Ini hanya dipakai
 * untuk pemeriksaan optimistis di FE (expiry & scope); otorisasi data tetap
 * dilakukan backend terhadap signature token.
 */
export function decodeAccessToken(
  accessToken: string | undefined | null,
): JwtPayload | null {
  if (!accessToken) return null;

  const parts = accessToken.split(".");
  if (parts.length !== 3) return null;

  const json = decodeBase64Url(parts[1]);
  if (!json) return null;

  try {
    return JSON.parse(json) as JwtPayload;
  } catch {
    return null;
  }
}

export function isAccessTokenExpired(
  accessToken: string | undefined | null,
): boolean {
  const payload = decodeAccessToken(accessToken);
  if (!payload) return true;
  if (typeof payload.exp !== "number") return false;

  return payload.exp * 1000 <= Date.now() + EXPIRY_SKEW_SECONDS * 1000;
}

/**
 * Sesi yang boleh membuka console admin: token harus milik platform admin.
 * Token tenant punya `tid` dan tidak punya `scope: "platform"`.
 */
export function isPlatformSession(session: Session | null | undefined): boolean {
  if (!session) return false;

  const payload = decodeAccessToken(session.accessToken);

  if (payload?.scope === "platform") return true;
  if (payload?.scope === "tenant") return false;
  if (payload?.tid) return false;
  if (session.user.scope === "tenant") return false;
  if (session.user.scope === "platform") return true;

  return /platform_?admin/i.test(session.user.role ?? "");
}

/**
 * Parse and validate the JSON stored in the session cookie. Returns `null`
 * for missing, malformed, expired, or structurally invalid sessions.
 */
export function parseSessionCookie(raw: string | undefined | null): Session | null {
  if (!raw) return null;

  try {
    const session = JSON.parse(raw) as Session;
    if (!session?.accessToken || !session.user?.id) {
      return null;
    }

    // Sesi platform admin tidak memiliki tenantId; sesi tenant wajib memilikinya.
    if (!session.user.tenantId && session.user.scope !== "platform") {
      return null;
    }

    if (session.user.scope !== "platform" && !session.user.tenantName) {
      return null;
    }

    // Cookie bisa bertahan lebih lama dari access token. Tanpa cek ini,
    // halaman admin mengira masih login lalu backend menolak dengan 401 —
    // penyebab utama loop /login <-> /home.
    if (isAccessTokenExpired(session.accessToken)) {
      return null;
    }

    return session;
  } catch {
    return null;
  }
}
