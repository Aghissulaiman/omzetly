export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { email?: string; password?: string };

    if (!body.email || !body.password) {
      return Response.json(
        { error: { message: "Email dan password wajib diisi." } },
        { status: 400 },
      );
    }

    // Call BE login - BE sets omzetly_session cookie and returns user data
    const BACKEND_API_URL = process.env.BACKEND_API_URL || "http://localhost:3000/api/v1";
    const beRes = await fetch(`${BACKEND_API_URL}/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      credentials: "include",
    });

    const bePayload = (await beRes.json().catch(() => null)) as {
      success: boolean;
      data?: { id: string; email: string; displayName: string; role: string };
      error?: { message?: string; code?: string };
    };

    if (!bePayload?.success) {
      return Response.json(
        { error: { message: "Login gagal" } },
        { status: 500 }
      );
    }

    // BE has already set omzetly_session cookie via res.cookie()
    // Just return success with user data
    return Response.json({
      success: true,
      user: bePayload.data,
    });
  } catch (error) {
    return Response.json({ error: { message: "Login gagal." } }, { status: 500 });
  }
}