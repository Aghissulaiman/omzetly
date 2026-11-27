import { BackendApiError, backendRequest } from "@/lib/api/client";
import { toSession } from "@/lib/auth/session-payload";
import { saveSession } from "@/lib/session";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { email?: string; password?: string };

    if (!body.email || !body.password) {
      return Response.json(
        { error: { message: "Email dan password wajib diisi." } },
        { status: 400 },
      );
    }

    const payload = await backendRequest<Parameters<typeof toSession>[0]>("/auth/login", {
      method: "POST",
      body: { email: body.email, password: body.password },
    });
    const session = toSession(payload);

    await saveSession(session);

    return Response.json({
      success: true,
      user: session.user,
      tenants: session.tenants,
    });
  } catch (error) {
    const status = error instanceof BackendApiError ? error.status : 500;
    const message = error instanceof Error ? error.message : "Login gagal.";
    return Response.json({ error: { message } }, { status });
  }
}
