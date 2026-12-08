/**
 * Session cookie primitives that are safe to use from both the proxy and
 * server components. This module intentionally does not import `next/headers`
 * so the proxy bundle stays free of request-scoped APIs.
 */

export const SESSION_COOKIE = "omzetly_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7;

export type SessionUser = {
  id: string;
  email: string;
  displayName: string;
  role: string;
  tenantId: string;
  tenantName: string;
  scope?: "tenant" | "platform";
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

/**
 * Parse and minimally validate the JSON stored in the session cookie.
 * Returns `null` for missing, malformed, or structurally invalid sessions.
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

    return session;
  } catch {
    return null;
  }
}
