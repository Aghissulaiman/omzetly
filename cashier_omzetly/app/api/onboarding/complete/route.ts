import { BackendApiError, backendRequest } from "@/lib/api/client";
import { readSession, saveSession } from "@/lib/session";

export async function POST(request: Request) {
  const session = await readSession();
  if (!session) {
    return Response.json(
      { error: { message: "Belum masuk. Silakan verifikasi OTP." } },
      { status: 401 },
    );
  }

  try {
    const body = await request.json().catch(() => null);
    const data = await backendRequest<{
      tenant: {
        id: string;
        name: string;
        businessType: string;
        currency: string;
      };
    }>("/onboarding/complete", {
      method: "POST",
      token: session.accessToken,
      body,
    });

    await saveSession({
      ...session,
      user: {
        ...session.user,
        displayName:
          (body as { displayName?: string })?.displayName ??
          session.user.displayName,
        tenantName: data.tenant.name,
        onboardingCompleted: true,
      },
    });

    return Response.json({ success: true, tenant: data.tenant });
  } catch (error) {
    const status = error instanceof BackendApiError ? error.status : 500;
    const message =
      status === 422
        ? "Data usaha belum valid. Periksa nama usaha, kategori, dan target omzet."
        : error instanceof Error
          ? error.message
          : "Gagal menyimpan profil usaha.";
    return Response.json({ error: { message } }, { status });
  }
}
