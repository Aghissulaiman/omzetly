import { BACKEND_API_URL } from "@/lib/env";
import { readPlatformSession } from "@/lib/session";

type RouteContext = { params: Promise<{ path: string[] }> };

type HttpMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

async function proxy(request: Request, context: RouteContext, method: HttpMethod) {
  const session = await readPlatformSession();
  if (!session) {
    return Response.json({ error: { message: "Belum masuk. Silakan login." } }, { status: 401 });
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
