import { BackendApiError, backendRequest } from "@/lib/api/client";
import { forwardedFor } from "@/lib/api/forwarded-for";

type CheckEmailResponse = { isPlatformAdmin: boolean };

/**
 * Dipakai setelah user memilih akun Google: pastikan emailnya terdaftar
 * sebagai admin platform SEBELUM kode OTP dikirim.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as { email?: string } | null;
    const email = body?.email?.trim().toLowerCase();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return Response.json(
        { error: { message: "Masukkan alamat email yang valid." } },
        { status: 400 },
      );
    }

    const data = await backendRequest<CheckEmailResponse>("/platform/auth/check-email", {
      method: "POST",
      body: { email },
      headers: forwardedFor(request),
    });

    return Response.json({ success: true, isPlatformAdmin: data.isPlatformAdmin });
  } catch (error) {
    const status = error instanceof BackendApiError ? error.status : 500;
    const message =
      status === 429
        ? "Terlalu banyak percobaan. Silakan tunggu beberapa saat lalu coba lagi."
        : error instanceof BackendApiError
          ? error.message
          : "Tidak dapat memverifikasi akun admin. Silakan coba lagi.";
    return Response.json({ error: { message } }, { status });
  }
}
