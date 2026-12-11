import { BackendApiError, backendRequest } from "@/lib/api/client";
import { saveSession } from "@/lib/session";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as {
      displayName?: string;
      email?: string;
      phone?: string;
      password?: string;
    } | null;

    if (!body?.displayName || !body?.email || !body?.phone || !body?.password) {
      return Response.json(
        { error: { message: "Data pendaftaran tidak lengkap." } },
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
    }>("/onboarding/register/complete", {
      method: "POST",
      body: {
        displayName: body.displayName,
        email: body.email,
        phone: body.phone,
        password: body.password,
      },
    });

    await saveSession({
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
      expiresIn: data.expiresIn,
      user: data.user,
      tenants: data.tenants,
    });

    return Response.json({ success: true, user: data.user, tenants: data.tenants });
  } catch (error) {
    const status = error instanceof BackendApiError ? error.status : 500;
    const message =
      error instanceof Error ? error.message : "Gagal menyelesaikan pendaftaran.";
    return Response.json({ error: { message } }, { status });
  }
}
