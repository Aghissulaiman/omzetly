import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "omzetly_session";

const AUTH_PAGES = ["/login", "/forgot-password"];
const AUTH_PREFIXES = ["/login/", "/forgot-password/", "/auth/"];

function isStaticAsset(pathname: string) {
  return (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon") ||
    pathname.startsWith("/icon") ||
    pathname.startsWith("/apple-icon") ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    pathname === "/manifest.webmanifest" ||
    /\.(?:png|jpg|jpeg|gif|svg|ico|webp|avif|css|js|map|txt|woff2?|ttf)$/i.test(pathname)
  );
}

function isPublicPath(pathname: string) {
  if (pathname === "/") return true;
  if (pathname === "/privacy" || pathname === "/terms" || pathname === "/payment") return true;
  if (pathname.startsWith("/payment/")) return true;
  if (pathname.startsWith("/privacy/") || pathname.startsWith("/terms/")) return true;
  if (AUTH_PAGES.includes(pathname)) return true;
  if (AUTH_PREFIXES.some((p) => pathname.startsWith(p))) return true;
  // Register flow (including onboarding/subscription finish) stays reachable
  // so new users can complete signup; logged-in redirect is handled separately.
  if (pathname === "/register" || pathname.startsWith("/register/")) return true;
  return false;
}

function isAuthEntryPage(pathname: string) {
  // Pages that a logged-in user should not see (send them to /home).
  if (pathname === "/") return true;
  if (pathname === "/login" || pathname.startsWith("/login/")) return true;
  // /register root is for new signups; logged-in users go home.
  // /register/onboarding and /register/subscription/* are allowed for logged-in flow.
  if (pathname === "/register") return true;
  if (pathname === "/forgot-password" || pathname.startsWith("/forgot-password/")) return true;
  return false;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Let API routes and static assets pass through.
  if (pathname.startsWith("/api") || isStaticAsset(pathname)) {
    return NextResponse.next();
  }

  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);

  // Logged in: block landing/auth entry pages -> go home.
  if (hasSession && isAuthEntryPage(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/home";
    url.search = "";
    return NextResponse.redirect(url);
  }

  // Not logged in: block protected app pages -> go login.
  if (!hasSession && !isPublicPath(pathname)) {
    const loginUrl = request.nextUrl.clone();
    const next = pathname + (request.nextUrl.search || "");
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    // Preserve intended destination for post-login redirect.
    if (next && next !== "/" && next.startsWith("/")) {
      loginUrl.searchParams.set("next", next);
    }
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};
