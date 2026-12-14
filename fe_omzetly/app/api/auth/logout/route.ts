import { NextResponse } from "next/server";
import { backendRequest } from "@/lib/api/client";
import { clearSession, readSession } from "@/lib/session";

async function doLogout(request: Request) {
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

  const url = new URL(request.url);
  const next = url.searchParams.get("next");
  if (next && next.startsWith("/")) {
    return NextResponse.redirect(new URL(next, url.origin));
  }
  return NextResponse.json({ success: true });
}

export async function POST(request: Request) {
  return doLogout(request);
}

export async function GET(request: Request) {
  return doLogout(request);
}
