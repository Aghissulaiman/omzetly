import { BackendApiError, backendRequest } from "@/lib/api/client";

type StartBody = {
  displayName?: string;
  email?: string;
  phone?: string;
  password?: string;
  agreeToTerms?: boolean;
};

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as StartBody | null;
    if (
      !body?.displayName ||
      !body.email ||
      !body.phone ||
      !body.password ||
      body.agreeToTerms !== true
    ) {
      return Response.json(
        {
          error: {
            message: "Lengkapi data wajib dan setujui syarat & ketentuan.",
          },
        },
        { status: 400 },
      );
    }

    const data = await backendRequest<{
      email: string;
      userId: string;
      devCode?: string;
    }>("/onboarding/register", {
      method: "POST",
      body: {
        displayName: body.displayName,
        email: body.email,
        phone: body.phone,
        password: body.password,
        agreeToTerms: true,
      },
    });

    return Response.json({
      success: true,
      email: data.email,
      devCode: data.devCode,
    });
  } catch (error) {
    const status = error instanceof BackendApiError ? error.status : 500;
    const message =
      status === 409
        ? "Email sudah terdaftar. Silakan masuk."
        : status === 422
          ? "Data pendaftaran belum valid. Periksa email, nomor telepon, dan password."
          : error instanceof Error
            ? error.message
            : "Registrasi gagal.";
    return Response.json({ error: { message } }, { status });
  }
}
