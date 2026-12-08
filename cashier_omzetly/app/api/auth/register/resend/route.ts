import { BackendApiError, backendRequest } from "@/lib/api/client";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as {
      email?: string;
    } | null;
    if (!body?.email) {
      return Response.json(
        { error: { message: "Email wajib diisi." } },
        { status: 400 },
      );
    }

    const data = await backendRequest<{
      devCode?: string;
      resendAfterSeconds?: number;
    }>("/onboarding/register/resend", {
      method: "POST",
      body: { email: body.email },
    });

    return Response.json({
      success: true,
      devCode: data.devCode,
      resendAfterSeconds: data.resendAfterSeconds ?? 60,
    });
  } catch (error) {
    const status = error instanceof BackendApiError ? error.status : 500;
    return Response.json(
      {
        error: {
          message:
            error instanceof Error ? error.message : "Gagal kirim ulang OTP.",
        },
      },
      { status },
    );
  }
}
