import { verifyOtp } from "@/lib/auth/otp-store";

type VerifyOtpBody = { email?: string; otp?: string };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | VerifyOtpBody
    | null;

  const email = body?.email?.trim();
  const otp = body?.otp?.trim();

  if (!email || !EMAIL_PATTERN.test(email)) {
    return Response.json(
      { error: { message: "Masukkan alamat email yang valid." } },
      { status: 400 },
    );
  }

  if (!otp || !/^\d{6}$/.test(otp)) {
    return Response.json(
      { error: { message: "Masukkan kode OTP 6 digit yang valid." } },
      { status: 400 },
    );
  }

  const result = verifyOtp(email, otp);

  if (!result.ok) {
    return Response.json(
      { error: { message: result.message } },
      { status: 400 },
    );
  }

  return Response.json({ success: true, resetToken: result.resetToken });
}
