import { BackendApiError, backendRequest } from "@/lib/api/client";
import { toSession } from "@/lib/auth/session-payload";
import { saveSession } from "@/lib/session";

type RegisterBody = {
  tenantName?: string;
  legalName?: string;
  businessType?: string;
  email?: string;
  displayName?: string;
  password?: string;
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as RegisterBody;

    if (!body.tenantName || !body.email || !body.displayName || !body.password) {
      return Response.json(
        { error: { message: "Nama usaha, nama, email, dan password wajib diisi." } },
        { status: 400 },
      );
    }
    if (body.password.length < 8) {
      return Response.json(
        { error: { message: "Password minimal 8 karakter." } },
        { status: 400 },
      );
    }

    const payload = await backendRequest<Parameters<typeof toSession>[0]>("/auth/register", {
      method: "POST",
      body: {
        tenantName: body.tenantName,
        legalName: body.legalName || undefined,
        businessType: body.businessType || undefined,
        email: body.email,
        displayName: body.displayName,
        password: body.password,
      },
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
    const message = error instanceof Error ? error.message : "Registrasi gagal.";
    return Response.json({ error: { message } }, { status });
  }
}
