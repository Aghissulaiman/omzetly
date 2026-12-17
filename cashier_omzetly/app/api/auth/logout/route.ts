import { NextResponse } from "next/server";
import { backendRequest } from "@/lib/api/client";
import { clearSession, readSession } from "@/lib/session";

async function performLogout() {
  const session = await readSession();

  if (session) {
    try {
      await backendRequest("/auth/logout", {
        method: "POST",
        token: session.accessToken,
        body: { refreshToken: session.refreshToken },
      });
    } catch {
      // Cookie lokal tetap dihapus walau backend sedang tidak tersedia.
    }
  }

  await clearSession();
}

export async function POST() {
  await performLogout();
  return Response.json({ success: true });
}

export async function GET(request: Request) {
  await performLogout();
  const url = new URL(request.url);
  const next = url.searchParams.get("next");
  const safeNext =
    next && next.startsWith("/") && !next.startsWith("//") ? next : "/login";

  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() || request.headers.get("host");
  const origin =
    (forwardedProto && forwardedHost ? `${forwardedProto}://${forwardedHost}` : null) ||
    process.env.NEXT_PUBLIC_CASHIER_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    url.origin;

  return NextResponse.redirect(new URL(safeNext, origin));
}
