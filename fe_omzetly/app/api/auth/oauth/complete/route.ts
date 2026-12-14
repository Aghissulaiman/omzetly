import { BackendApiError, backendRequest } from "@/lib/api/client";
import { forwardedFor } from "@/lib/api/forwarded-for";
import { toSession } from "@/lib/auth/session-payload";
import { saveSession } from "@/lib/session";

type AdminSupabaseLogin = {
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
  scope?: "platform";
  user: {
    id: string;
    email: string;
    displayName: string;
    role: string;
    platformRole?: string;
    tenantId?: string;
    tenantName?: string;
  };
  tenants?: Array<{
    tenantId: string;
    tenantName: string;
    role: string;
    status?: string;
  }>;
};

/**
 * Menukar sesi Supabase (hasil OTP email / Google OAuth) menjadi sesi admin
 * platform. Backend memverifikasi token Supabase dan memastikan email terdaftar
 * sebagai platform admin sebelum menerbitkan token.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as
      | { supabaseAccessToken?: string }
      | null;

    const supabaseAccessToken = body?.supabaseAccessToken?.trim();
    if (!supabaseAccessToken) {
      return Response.json(
        { error: { message: "Sesi verifikasi tidak ditemukan. Silakan masuk ulang." } },
        { status: 400 },
      );
    }

    const data = await backendRequest<AdminSupabaseLogin>("/platform/auth/supabase", {
      method: "POST",
      body: { supabaseAccessToken },
      headers: forwardedFor(request),
    });

    if (!data.accessToken) {
      return Response.json(
        { error: { message: "Login gagal: token akses tidak diterima dari backend." } },
        { status: 502 },
      );
    }

    const session = toSession({
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
      expiresIn: data.expiresIn,
      user: data.user,
      tenants: data.tenants ?? [],
      scope: "platform",
    });

    await saveSession(session, true);

    return Response.json({ success: true, user: session.user });
  } catch (error) {
    const status = error instanceof BackendApiError ? error.status : 500;
    const message =
      status === 429
        ? "Terlalu banyak percobaan masuk. Silakan tunggu beberapa saat lalu coba lagi."
        : error instanceof Error
          ? error.message
          : "Gagal membuat sesi admin. Silakan coba lagi.";
    return Response.json({ error: { message } }, { status });
  }
}
