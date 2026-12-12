import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/auth/session-cookie";
import { verifyPlatformSession } from "@/lib/auth/session-verify";
import { clearSession, readPlatformSession } from "@/lib/session";

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

export async function GET() {
  const rawCookie = (await cookies()).get(SESSION_COOKIE)?.value;
  const session = await readPlatformSession();

  // Missing, malformed, expired, atau sesi tenant: hapus cookie supaya
  // halaman /login tidak mengira user masih terautentikasi lalu membalikkan
  // user ke /home (penyebab loop login <-> home).
  if (!session) {
    await clearSession();
    return Response.json(
      {
        authenticated: false,
        // Jangan tampilkan "sesi berakhir" untuk kunjungan pertama tanpa cookie.
        ...(rawCookie ? { reason: "session_invalid" } : {}),
      },
      { status: 200, headers: NO_STORE },
    );
  }

  // Pemeriksaan authoritative: token bisa saja belum expired tapi sudah
  // dicabut / akun dinonaktifkan backend.
  const verification = await verifyPlatformSession(session);
  if (verification === "invalid") {
    await clearSession();
    return Response.json(
      { authenticated: false, reason: "session_rejected" },
      { status: 200, headers: NO_STORE },
    );
  }

  // Fail-closed untuk UI admin, tetapi cookie tidak dihapus agar sesi yang
  // sebenarnya masih valid tidak hilang hanya karena backend sedang down.
  if (verification !== "valid") {
    return Response.json(
      { authenticated: false, reason: "session_unverified" },
      { status: 200, headers: NO_STORE },
    );
  }

  return Response.json(
    {
      authenticated: true,
      user: {
        id: session.user.id,
        displayName: session.user.displayName,
        tenantName: session.user.tenantName,
        role: session.user.role,
        platformRole: session.user.platformRole,
        email: session.user.email,
        // `scope` dipakai oleh platform admin console (/home) untuk memastikan
        // sesi ini adalah admin platform, bukan sesi tenant.
        scope: session.user.scope,
      },
    },
    { headers: NO_STORE },
  );
}

/** Dipakai sebelum redirect ke /login agar cookie lama tidak memicu loop. */
export async function DELETE() {
  await clearSession();
  return Response.json({ success: true }, { headers: NO_STORE });
}
