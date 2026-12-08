import { BackendApiError, backendRequest } from "@/lib/api/client";
import { saveSession } from "@/lib/session";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as {
      email?: string;
      code?: string;
    } | null;
    if (!body?.email || !body.code) {
      return Response.json(
        { error: { message: "Email dan kode OTP wajib diisi." } },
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
    }>("/onboarding/register/verify", {
      method: "POST",
      body: { email: body.email, code: body.code },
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
    return Response.json(
      {
        error: {
          message: error instanceof Error ? error.message : "Verifikasi gagal.",
        },
      },
      { status },
    );
  }
}
