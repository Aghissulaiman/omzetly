import { toSession } from "@/lib/auth/session-payload";
import { saveSession } from "@/lib/session";
import { BACKEND_API_URL } from "@/lib/env";

type BeLoginPayload = {
  success?: boolean;
  data?: {
    id?: string;
    email?: string;
    displayName?: string;
    role?: string;
    platformRole?: string;
    tenantId?: string;
    tenantName?: string;
    scope?: "tenant" | "platform";
    accessToken?: string;
    refreshToken?: string;
    expiresIn?: string;
    tokens?: {
      accessToken?: string;
      refreshToken?: string;
      expiresIn?: string;
    };
    tenants?: Array<{
      tenantId: string;
      tenantName: string;
      role: string;
      status?: string;
    }>;
    user?: {
      id?: string;
      email?: string;
      displayName?: string;
      role?: string;
      platformRole?: string;
      tenantId?: string;
      tenantName?: string;
    };
  };
  error?: { message?: string; code?: string };
};

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as
      | { email?: string; password?: string; rememberMe?: boolean }
      | null;

    if (!body?.email || !body?.password) {
      return Response.json(
        { error: { message: "Email dan password wajib diisi." } },
        { status: 400 },
      );
    }

    let beRes: Response;
    try {
      beRes = await fetch(`${BACKEND_API_URL}/platform/auth/login`, {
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
        beRes.status === 401
          ? "Email atau password salah, atau akun ini bukan admin platform. Gunakan akun admin yang terdaftar."
          : beLogin.error?.message || "Login gagal.";
      return Response.json({ error: { message } }, { status: beRes.status || 500 });
    }

    // Backend bisa mengirim token langsung di `data` atau di `data.tokens`.
    // Bentuk yang tidak terbaca membuat cookie tersimpan tanpa accessToken:
    // proxy menganggap user belum login, sedangkan halaman login menganggap
    // sudah login -> loop /login <-> /home.
    const rawData = beLogin.data;
    const userObj = rawData?.user ?? {};
    const nestedTokens = rawData?.tokens ?? {};

    if (!userObj.id) {
      return Response.json(
        { error: { message: "Login gagal: data user dari backend tidak lengkap." } },
        { status: 502 },
      );
    }

    const accessToken = rawData?.accessToken ?? nestedTokens.accessToken ?? "";
    const refreshToken = rawData?.refreshToken ?? nestedTokens.refreshToken ?? "";
    const expiresIn = rawData?.expiresIn ?? nestedTokens.expiresIn ?? "";

    if (!accessToken) {
      return Response.json(
        { error: { message: "Login gagal: token akses tidak diterima dari backend." } },
        { status: 502 },
      );
    }

    const platformRole = (userObj.platformRole ?? "").trim();
    const scope =
      rawData?.scope ??
      (userObj.role === "platform_admin" || platformRole ? "platform" : undefined);

    // Jangan pernah menyimpan sesi tenant ke cookie console admin.
    if (scope !== "platform" && userObj.role !== "platform_admin" && !platformRole) {
      return Response.json(
        {
          error: {
            message:
              "Akun ini bukan admin platform. Gunakan akun admin yang terdaftar.",
          },
        },
        { status: 403 },
      );
    }

    const user = {
      id: userObj.id,
      email: userObj.email ?? "",
      displayName: userObj.displayName ?? "",
      // Gunakan role platform sebenarnya (superadmin/admin/support/finance)
      // agar menu RBAC tidak memberi semua orang akses superadmin.
      role: platformRole || userObj.role || "platform_admin",
      platformRole: platformRole || undefined,
      tenantId: userObj.tenantId ?? "",
      tenantName: userObj.tenantName ?? "",
      scope: "platform" as const,
    };
    const tenants = rawData?.tenants ?? [];

    const session = toSession({
      accessToken,
      refreshToken,
      expiresIn,
      user,
      tenants,
      scope: "platform",
    } as Parameters<typeof toSession>[0]);

    await saveSession(session, body.rememberMe !== false);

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