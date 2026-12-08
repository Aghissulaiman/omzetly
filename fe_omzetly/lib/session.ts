import { cookies, headers } from "next/headers";

export const SESSION_COOKIE = "omzetly_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7;

export type SessionUser = {
  id: string;
  email: string;
  displayName: string;
  role: string;
  tenantId: string;
  tenantName: string;
  scope?: 'tenant' | 'platform';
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

export async function readSession(): Promise<Session | null> {
  const raw = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!raw) return null;

  try {
    const session = JSON.parse(raw) as Session;
    if (!session.accessToken || !session.user?.id) return null;
    if (!session.user?.tenantId && session.user?.scope !== 'platform') return null;
    if (session.user?.scope !== 'platform' && !session.user?.tenantName) {
      return null;
    }
    return session;
  } catch {
    return null;
  }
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
