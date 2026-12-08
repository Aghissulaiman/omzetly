import { toSession } from "@/lib/auth/session-payload";
import { saveSession } from "@/lib/session";
import { BACKEND_API_URL } from "@/lib/env";

type BeLoginPayload = {
  success?: boolean;
  data?: {
    success?: boolean;
    data?: {
      id?: string;
      email?: string;
      displayName?: string;
      role?: string;
      tenantId?: string;
      tenantName?: string;
      accessToken?: string;
      refreshToken?: string;
      expiresIn?: string;
      onboardingCompleted?: boolean;
      tenants?: Array<{
        tenantId: string;
        tenantName: string;
        role: string;
        status?: string;
      }>;
    };
  };
  error?: { message?: string; code?: string };
};

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as
      | { email?: string; password?: string }
      | null;

    if (!body?.email || !body?.password) {
      return Response.json(
        { error: { message: "Email dan password wajib diisi." } },
        { status: 400 },
      );
    }

    let beRes: Response;
    try {
      beRes = await fetch(`${BACKEND_API_URL}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: body.email, password: body.password }),
      });
    } catch {
      return Response.json(
        {
          error: {
            message:
              "Tidak dapat terhubung ke server backend. Pastikan service_omzetly berjalan.",
          },
        },
        { status: 502 },
      );
    }

    const beLogin = ((await beRes.json().catch(() => null)) ?? {}) as BeLoginPayload;

    if (!beRes.ok || !beLogin?.success) {
      const message =
        beLogin.error?.message ||
        (beRes.status === 401 ? "Email atau password salah." : "Login gagal.");
      return Response.json({ error: { message } }, { status: beRes.status || 500 });
    }

    // Backend wraps response as { success, data: { success, data: { ...user, tokens, tenants } } }
    const rawData = beLogin.data?.data;
    const user = rawData
      ? {
          id: rawData.id,
          email: rawData.email ?? "",
          displayName: rawData.displayName ?? "",
          role: rawData.role ?? "",
          tenantId: rawData.tenantId ?? "",
          tenantName: rawData.tenantName ?? "",
          onboardingCompleted: rawData.onboardingCompleted,
        }
      : null;
    const accessToken = rawData?.accessToken ?? "";
    const refreshToken = rawData?.refreshToken ?? "";
    const expiresIn = rawData?.expiresIn ?? "";
    const tenants = rawData?.tenants ?? [];

    if (!user?.id) {
      return Response.json(
        { error: { message: "Login gagal: data user dari backend tidak lengkap." } },
        { status: 502 },
      );
    }

    const session = toSession({
      accessToken,
      refreshToken,
      expiresIn,
      user,
      tenants,
    } as Parameters<typeof toSession>[0]);

    await saveSession(session);

    return Response.json({
      success: true,
      user: session.user,
      tenants: session.tenants,
    });
  } catch (error) {
    console.error("[auth/login] Unexpected error:", error);
    return Response.json({ error: { message: "Login gagal." } }, { status: 500 });
  }
}