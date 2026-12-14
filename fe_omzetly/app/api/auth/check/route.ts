import { BackendApiError, backendRequest } from "@/lib/api/client";
import { forwardedFor } from "@/lib/api/forwarded-for";

type CheckResponse = {
  user: {
    id: string;
    email: string;
    displayName: string;
    role: string;
    platformRole?: string;
  };
};

/**
 * Langkah pertama login admin: validasi email + password ke backend tanpa
 * menerbitkan token. Kode OTP baru dikirim setelah kredensial terbukti benar.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as
      | { email?: string; password?: string }
      | null;

    const email = body?.email?.trim().toLowerCase();
    const password = body?.password ?? "";

    if (!email || !password) {
      return Response.json(
        { error: { message: "Email dan password wajib diisi." } },
        { status: 400 },
      );
    }

    const data = await backendRequest<CheckResponse>("/platform/auth/check", {
      method: "POST",
      body: { email, password },
      headers: forwardedFor(request),
    });

    return Response.json({ success: true, user: data.user });
  } catch (error) {
    const status = error instanceof BackendApiError ? error.status : 500;
    const message =
      status === 429
        ? "Terlalu banyak percobaan masuk. Silakan tunggu beberapa saat lalu coba lagi."
        : error instanceof BackendApiError
          ? error.message
          : "Tidak dapat memvalidasi kredensial admin. Silakan coba lagi.";
    return Response.json({ error: { message } }, { status });
  }
}
