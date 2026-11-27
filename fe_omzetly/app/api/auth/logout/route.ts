import { backendRequest } from "@/lib/api/client";
import { clearSession, readSession } from "@/lib/session";

export async function POST() {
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
  return Response.json({ success: true });
}
