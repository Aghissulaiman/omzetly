import { BackendApiError, backendRequest } from "@/lib/api/client";
import { saveSession } from "@/lib/session";

type Body = {
  supabaseAccessToken?: string;
  email?: string;
  displayName?: string;
  phone?: string;
};

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as Body | null;
    const supabaseAccessToken = body?.supabaseAccessToken?.trim();
    const email = body?.email?.trim().toLowerCase();
    const displayName = body?.displayName?.trim() || (email ? email.split("@")[0] : "");
    const phone = body?.phone?.trim() || undefined;

    if (!supabaseAccessToken || !email) {
      return Response.json(
        { error: { message: "Data autentikasi Google tidak lengkap." } },
        { status: 400 },
      );
    }

    const data = await backendRequest<{
      accessToken: string;
      refreshToken: string;
      expiresIn: string;
      user: {
        id: string;
        email: string;
        displayName: string;
        role: string;
        tenantId: string;
        tenantName: string;
        onboardingCompleted?: boolean;
      };
      tenants: Array<{
        tenantId: string;
        tenantName: string;
        role: string;
        status: string;
        onboardingCompleted?: boolean;
      }>;
    }>("/onboarding/oauth/complete", {
      method: "POST",
      body: { email, displayName, phone, supabaseAccessToken },
    });

    await saveSession({
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
      expiresIn: data.expiresIn,
      user: data.user,
      tenants: data.tenants,
    });

    return Response.json({ success: true, user: data.user });
  } catch (error) {
    const status = error instanceof BackendApiError ? error.status : 500;
    const message = error instanceof Error ? error.message : "Gagal menyinkronkan akun Google.";
    return Response.json({ error: { message } }, { status });
  }
}
