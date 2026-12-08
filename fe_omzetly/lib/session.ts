import { cookies, headers } from "next/headers";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  parseSessionCookie,
  type Session,
  type SessionTenant,
  type SessionUser,
} from "@/lib/auth/session-cookie";

export {
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  parseSessionCookie,
  type Session,
  type SessionTenant,
  type SessionUser,
};

export async function readSession(): Promise<Session | null> {
  const raw = (await cookies()).get(SESSION_COOKIE)?.value;
  return parseSessionCookie(raw);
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
