import { BACKEND_ORIGIN } from "@/lib/env";
import { readSession } from "@/lib/session";

/**
 * Memberikan token akses + alamat WebSocket hanya untuk sesi yang sudah login.
 * Token dibutuhkan karena browser tidak bisa mengirim header Authorization
 * saat melakukan upgrade WebSocket.
 */
export async function GET() {
  const session = await readSession();
  if (!session) {
    return Response.json({ error: { message: "Belum masuk." } }, { status: 401 });
  }

  const wsUrl = `${BACKEND_ORIGIN.replace(/^http/, "ws").replace(/\/+$/, "")}/ws`;
  return Response.json({
    success: true,
    data: { token: session.accessToken, url: wsUrl },
  });
}
