import { BACKEND_API_URL } from "@/lib/env";
import { decodeAccessToken, type Session } from "./session-cookie";

export async function refreshPlatformSession(session: Session): Promise<Session | null> {
  if (!session?.refreshToken || session.refreshToken.length < 10) return null;
  try {
    const res = await fetch(`${BACKEND_API_URL}/platform/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: session.refreshToken }),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const payload = (await res.json().catch(() => null)) as {
      success?: boolean;
      data?: {
        accessToken?: string;
        refreshToken?: string;
        expiresIn?: string;
        user?: { id?: string; email?: string; displayName?: string; role?: string; platformRole?: string };
      };
    } | null;
    const data = payload?.data;
    if (!payload?.success || !data?.accessToken) return null;

    const next: Session = {
      accessToken: data.accessToken,
      refreshToken: data.refreshToken || session.refreshToken,
      expiresIn: data.expiresIn || session.expiresIn,
      user: {
        id: data.user?.id || session.user.id,
        email: data.user?.email || session.user.email,
        displayName: data.user?.displayName || session.user.displayName,
        role: data.user?.role || session.user.role,
        tenantId: session.user.tenantId,
        tenantName: session.user.tenantName,
        scope: "platform",
        platformRole: data.user?.platformRole || session.user.platformRole,
      },
      tenants: session.tenants ?? [],
    };
    const decoded = decodeAccessToken(next.accessToken);
    if (decoded?.scope && decoded.scope !== "platform") return null;
    return next;
  } catch {
    return null;
  }
}
