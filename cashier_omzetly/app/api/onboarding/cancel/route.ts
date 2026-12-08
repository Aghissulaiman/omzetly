import { BackendApiError, backendRequest } from "@/lib/api/client";
import { clearSession, readSession } from "@/lib/session";

export async function POST() {
  const session = await readSession();
  if (!session) {
    return Response.json(
      { error: { message: "Sesi tidak ditemukan. Silakan masuk kembali." } },
      { status: 401 },
    );
  }

  try {
    await backendRequest("/onboarding/cancel", {
      method: "POST",
      token: session.accessToken,
    });

    await clearSession();
    return Response.json({ success: true });
  } catch (error) {
    const status = error instanceof BackendApiError ? error.status : 500;
    if (status === 401) await clearSession();

    return Response.json(
      {
        error: {
          message:
            error instanceof Error
              ? error.message
              : "Gagal membatalkan pendaftaran.",
        },
      },
      { status },
    );
  }
}
