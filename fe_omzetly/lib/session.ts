import { cookies, headers } from "next/headers";
import { connection } from "next/server";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  isPlatformSession,
  parseSessionCookie,
  type Session,
  type SessionTenant,
  type SessionUser,
} from "./auth/session-cookie";

export {
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  isPlatformSession,
  parseSessionCookie,
};

export type { Session, SessionTenant, SessionUser };

/** Sesi apa pun yang strukturnya valid dan token aksesnya belum kedaluwarsa. */
export async function readSession(): Promise<Session | null> {
  // Pemeriksaan expiry memakai Date.now(). Tanpa `connection()`, Next.js
  // mengeksekusinya saat prerender dan menggagalkan build
  // ("blocking-prerender-current-time"). Paksa berjalan per request.
  await connection();
  const raw = (await cookies()).get(SESSION_COOKIE)?.value;
  return parseSessionCookie(raw);
}

/**
 * Sesi admin console: wajib valid DAN milik platform admin. Semua halaman
 * admin memakai helper ini supaya cookie tenant tidak pernah membuka UI admin.
 */
export async function readPlatformSession(): Promise<Session | null> {
  const session = await readSession();
  return isPlatformSession(session) ? session : null;
}

export async function saveSession(session: Session, remember = true): Promise<void> {
  const requestHeaders = await headers();
  const forwardedProto = requestHeaders.get("x-forwarded-proto")?.split(",")[0]?.trim();
  (await cookies()).set(SESSION_COOKIE, JSON.stringify(session), {
    httpOnly: true,
    sameSite: "lax",
    secure: (forwardedProto ?? "http") === "https",
    path: "/",
    // Tanpa maxAge, cookie menjadi session cookie yang hilang saat browser ditutup.
    maxAge: remember ? SESSION_MAX_AGE : undefined,
  });
}

export async function clearSession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}
