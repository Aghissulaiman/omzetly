import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, parseSessionCookie } from "@/lib/auth/session-cookie";

/**
 * Early auth guard. Runs before protected routes render so unauthenticated
 * visitors never receive protected HTML (no flash of app content).
 *
 * The in-app guard in `app/(app)/layout.tsx` is the defense-in-depth layer
 * for cases where a session becomes invalid after this check.
 */
export function proxy(request: NextRequest) {
  const rawSession = request.cookies.get(SESSION_COOKIE)?.value;
  const session = parseSessionCookie(rawSession);

  if (session) return NextResponse.next();

  const loginUrl = request.nextUrl.clone();
  const next = `${request.nextUrl.pathname}${request.nextUrl.search}`;
  loginUrl.pathname = "/login";
  loginUrl.search = "";
  loginUrl.searchParams.set("next", next);

  const response = NextResponse.redirect(loginUrl);
  // Drop malformed/empty cookies so the browser does not keep sending them.
  if (rawSession) response.cookies.delete(SESSION_COOKIE);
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
