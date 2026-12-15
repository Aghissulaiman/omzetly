import { BACKEND_ORIGIN } from "@/lib/env";

export async function GET(request: Request) {
  try {
    const incoming = new URL(request.url);
    const target = new URL(`${BACKEND_ORIGIN}/public/testimonials`);
    const limit = incoming.searchParams.get("limit");
    if (limit) target.searchParams.set("limit", limit);

    const res = await fetch(target, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    const text = await res.text();
    return new Response(text || "{}", {
      status: res.status,
      headers: { "Content-Type": res.headers.get("content-type") ?? "application/json" },
    });
  } catch {
    return Response.json(
      { error: { message: "Gagal memuat testimoni." } },
      { status: 502 },
    );
  }
}
