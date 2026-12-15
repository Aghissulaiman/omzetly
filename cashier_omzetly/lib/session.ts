import { cookies, headers } from "next/headers";

export const SESSION_COOKIE = "omzetly_session";
// Sesi kasir disimpan 30 hari agar tidak perlu login ulang saat aplikasi
// ditutup atau server di-restart. Token akses backend memakai durasi yang sama.
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 hari

export type SessionUser = {
  id: string;
  email: string;
  displayName: string;
  role: string;
  tenantId: string;
  tenantName: string;
  onboardingCompleted?: boolean;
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
    if (!session.accessToken || !session.user?.id || !session.user?.tenantId)
      return null;
    return session;
  } catch {
    return null;
  }
}

export async function saveSession(session: Session): Promise<void> {
  const requestHeaders = await headers();
  const forwardedProto = requestHeaders
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim();
  (await cookies()).set(SESSION_COOKIE, JSON.stringify(session), {
    httpOnly: true,
    sameSite: "lax",
    secure: (forwardedProto ?? "http") === "https",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export async function clearSession(): Promise<void> {
  const cookieStore = await cookies();
  const requestHeaders = await headers();
  const forwardedProto = requestHeaders.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const secure = (forwardedProto ?? "http") === "https";

  // Hapus total cookie sesi (bukan hanya menyimpan state kosong).
  cookieStore.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: 0,
  });
  cookieStore.delete(SESSION_COOKIE);
}
