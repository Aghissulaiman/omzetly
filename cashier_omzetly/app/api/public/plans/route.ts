import { BACKEND_API_URL } from "@/lib/env";

export async function GET() {
  try {
    const res = await fetch(`${BACKEND_API_URL}/subscriptions/plans`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    const text = await res.text();
    return new Response(text || "{}", {
      status: res.status,
      headers: { "Content-Type": res.headers.get("content-type") ?? "application/json" },
    });
  } catch {
    return Response.json({ error: { message: "Gagal memuat paket langganan." } }, { status: 502 });
  }
}
