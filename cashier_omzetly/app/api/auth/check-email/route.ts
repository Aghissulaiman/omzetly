import { BackendApiError, backendRequest } from "@/lib/api/client";

type CheckEmailResponse = { exists: boolean };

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

    const data = await backendRequest<CheckEmailResponse>("/auth/check-email", {
      method: "POST",
      body: { email },
    });

    return Response.json({ success: true, exists: data.exists });
  } catch (error) {
    const status = error instanceof BackendApiError ? error.status : 500;
    const message =
      status === 429
        ? "Terlalu banyak percobaan. Silakan tunggu beberapa saat lalu coba lagi."
        : error instanceof Error
          ? error.message
          : "Tidak dapat memverifikasi akun. Silakan coba lagi.";
    return Response.json({ error: { message } }, { status });
  }
}
