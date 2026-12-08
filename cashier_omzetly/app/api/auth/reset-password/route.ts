import { consumeResetToken } from "@/lib/auth/otp-store";

type ResetPasswordBody = {
  email?: string;
  resetToken?: string;
  password?: string;
  confirmPassword?: string;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | ResetPasswordBody
    | null;

  const email = body?.email?.trim();
  const resetToken = body?.resetToken?.trim();
  const password = body?.password;
  const confirmPassword = body?.confirmPassword;

  if (!email || !EMAIL_PATTERN.test(email)) {
    return Response.json(
      { error: { message: "Masukkan alamat email yang valid." } },
      { status: 400 },
    );
  }

  if (!resetToken) {
    return Response.json(
      { error: { message: "Sesi reset password tidak valid. Ulangi verifikasi OTP." } },
      { status: 400 },
    );
  }

  if (!password || password.length < 8) {
    return Response.json(
      { error: { message: "Password minimal 8 karakter." } },
      { status: 400 },
    );
  }

  if (password !== confirmPassword) {
    return Response.json(
      { error: { message: "Konfirmasi password tidak sama." } },
      { status: 400 },
    );
  }

  if (!consumeResetToken(email, resetToken)) {
    return Response.json(
      { error: { message: "Token reset password tidak valid atau kedaluwarsa." } },
      { status: 400 },
    );
  }

  // Mock lokal: password belum tersimpan ke database backend.
  // Saat backend siap, route ini tinggal diteruskan ke endpoint backend.
  return Response.json({
    success: true,
    authenticated: false,
    message: "Password berhasil diperbarui.",
  });
}
