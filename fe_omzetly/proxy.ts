import { NextResponse, type NextRequest } from "next/server";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  decodeAccessToken,
  hasUsableRefreshToken,
  isAccessTokenExpired,
  isPlatformSession,
  parseSessionCookie,
  type Session,
} from "@/lib/auth/session-cookie";

const BACKEND_API_URL = (process.env.BACKEND_API_URL ?? "http://localhost:3000/api/v1").replace(/\/+$/, "");

function loginRedirect(request: NextRequest, clearCookie: boolean) {
  const loginUrl = request.nextUrl.clone();
  const next = `${request.nextUrl.pathname}${request.nextUrl.search}`;
  loginUrl.pathname = "/login";
  loginUrl.search = "";
  loginUrl.searchParams.set("next", next);
  const response = NextResponse.redirect(loginUrl);
  if (clearCookie) response.cookies.delete(SESSION_COOKIE);
  return response;
}

async function refreshPlatformSession(session: Session): Promise<Session | null> {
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
        user?: {
          id?: string;
          email?: string;
          displayName?: string;
          role?: string;
          platformRole?: string;
        };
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
    // Pastikan token hasil refresh memang platform.
    const decoded = decodeAccessToken(next.accessToken);
    if (decoded?.scope && decoded.scope !== "platform") return null;
    return next;
  } catch {
    return null;
  }
}

/**
 * Early auth guard. Runs before protected routes render so unauthenticated
 * visitors never receive protected HTML (no flash of app content).
 *
 * The in-app guard in `app/(app)/layout.tsx` is the defense-in-depth layer
 * that also verifies the token with the backend.
 */
export async function proxy(request: NextRequest) {
  const rawSession = request.cookies.get(SESSION_COOKIE)?.value;
  const session = parseSessionCookie(rawSession);

  // Sesi tidak valid / tidak ada refresh token yang bisa dipakai.
  if (!isPlatformSession(session)) {
    return loginRedirect(request, !!rawSession);
  }

  // Access token masih valid: lanjut.
  if (!isAccessTokenExpired(session!.accessToken)) {
    return NextResponse.next();
  }

  // Access token expired tapi refresh token masih valid: refresh otomatis.
  if (!hasUsableRefreshToken(session) || !session?.refreshToken || session.refreshToken.length < 10) {
    return loginRedirect(request, true);
  }

  const refreshed = await refreshPlatformSession(session!);
  if (!refreshed) {
    return loginRedirect(request, true);
  }

  const response = NextResponse.next();
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  response.cookies.set(SESSION_COOKIE, JSON.stringify(refreshed), {
    httpOnly: true,
    sameSite: "lax",
    secure: (forwardedProto ?? request.nextUrl.protocol.replace(":", "")) === "https",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
  return response;
}

export const config = {
  matcher: [
    "/home/:path*",
    "/modules/:path*",
    "/roles/:path*",
    "/tickets/:path*",
    "/accounts/:path*",
    "/billing/:path*",
    "/announcements/:path*",
    "/audit/:path*",
    "/settings/:path*",
  ],
};
