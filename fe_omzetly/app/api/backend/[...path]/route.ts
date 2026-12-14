import { BACKEND_API_URL } from "@/lib/env";
import { decodeAccessToken, hasUsableRefreshToken, isAccessTokenExpired, type Session } from "@/lib/auth/session-cookie";
import { readPlatformSession, saveSession } from "@/lib/session";

type RouteContext = { params: Promise<{ path: string[] }> };

type HttpMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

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
    await saveSession(next, true);
    return next;
  } catch {
    return null;
  }
}

async function proxy(request: Request, context: RouteContext, method: HttpMethod) {
  let session = await readPlatformSession();
  if (!session) {
    return Response.json({ error: { message: "Belum masuk. Silakan login." } }, { status: 401 });
  }
  if (isAccessTokenExpired(session.accessToken) && hasUsableRefreshToken(session) && session.refreshToken?.length >= 10) {
    session = (await refreshPlatformSession(session)) ?? session;
  }

  const { path } = await context.params;
  const target = new URL(`${BACKEND_API_URL}/${path.map(encodeURIComponent).join("/")}`);
  const incoming = new URL(request.url);
  for (const [key, value] of incoming.searchParams) target.searchParams.set(key, value);

  const body = method === "GET" || method === "DELETE" ? undefined : await request.text();
  const response = await fetch(target, {
    method,
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${session.accessToken}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body,
    cache: "no-store",
  });

  const text = await response.text();
  return new Response(text || null, {
    status: response.status,
    headers: {
      "Content-Type": response.headers.get("content-type") ?? "application/json",
    },
  });
}

export async function GET(request: Request, context: RouteContext) {
  return proxy(request, context, "GET");
}

export async function POST(request: Request, context: RouteContext) {
  return proxy(request, context, "POST");
}

export async function PATCH(request: Request, context: RouteContext) {
  return proxy(request, context, "PATCH");
}

export async function PUT(request: Request, context: RouteContext) {
  return proxy(request, context, "PUT");
}

export async function DELETE(request: Request, context: RouteContext) {
  return proxy(request, context, "DELETE");
}
