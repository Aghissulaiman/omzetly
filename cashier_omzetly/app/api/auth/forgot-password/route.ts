import { issueOtp } from "@/lib/auth/otp-store";

type ForgotPasswordBody = { email?: string };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | ForgotPasswordBody
    | null;

  const email = body?.email?.trim();

  if (!email || !EMAIL_PATTERN.test(email)) {
    return Response.json(
      { error: { message: "Masukkan alamat email yang valid." } },
      { status: 400 },
    );
  }

  issueOtp(email);

  // Pesan generik agar tidak membocorkan apakah email terdaftar atau tidak.
  return Response.json({
    success: true,
    message:
      "Jika email terdaftar, kode verifikasi akan dikirim ke alamat tersebut.",
  });
}
