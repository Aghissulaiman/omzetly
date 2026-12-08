import { BackendApiError, backendRequest } from "@/lib/api/client";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    email?: string;
  } | null;
  const email = body?.email?.trim();

  if (!email) {
    return Response.json(
      { error: { message: "Email wajib diisi." } },
      { status: 400 },
    );
  }

  try {
    const data = await backendRequest<{
      success: boolean;
      cancelled: boolean;
    }>("/onboarding/register/cancel", {
      method: "POST",
      body: { email },
    });

    return Response.json({ success: true, cancelled: data.cancelled });
  } catch (error) {
    const status = error instanceof BackendApiError ? error.status : 500;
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
