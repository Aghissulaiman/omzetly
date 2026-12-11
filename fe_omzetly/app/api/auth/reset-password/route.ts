import { BackendApiError, backendRequest } from "@/lib/api/client";

type ResetPasswordBody = {
  email?: string;
  password?: string;
  confirmPassword?: string;
  supabaseAccessToken?: string;
};

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as ResetPasswordBody | null;
  const email = body?.email?.trim().toLowerCase();
  const password = body?.password;
  const confirmPassword = body?.confirmPassword;
  const supabaseAccessToken = body?.supabaseAccessToken?.trim();

  if (!email) {
    return Response.json({ error: { message: "Masukkan alamat email yang valid." } }, { status: 400 });
  }
  if (!password || password.length < 8) {
    return Response.json({ error: { message: "Password minimal 8 karakter." } }, { status: 400 });
  }
  if (password !== confirmPassword) {
    return Response.json({ error: { message: "Konfirmasi password tidak sama." } }, { status: 400 });
  }
  if (!supabaseAccessToken) {
    return Response.json(
      { error: { message: "Sesi reset password tidak valid. Ulangi verifikasi OTP." } },
      { status: 400 },
    );
  }

  try {
    await backendRequest<{ success: boolean }>("/auth/reset-password", {
      method: "POST",
      body: { email, password, supabaseAccessToken },
    });
    return Response.json({ success: true, authenticated: false, message: "Password berhasil diperbarui." });
  } catch (error) {
    const status = error instanceof BackendApiError ? error.status : 500;
    const message = error instanceof Error ? error.message : "Gagal memperbarui password.";
    return Response.json({ error: { message } }, { status });
  }
}
