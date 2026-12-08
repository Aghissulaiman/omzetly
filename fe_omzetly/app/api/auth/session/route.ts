import { readSession } from "@/lib/session";

export async function GET() {
  const session = await readSession();

  if (!session) {
    return Response.json({ authenticated: false }, { status: 200 });
  }

  return Response.json({
    authenticated: true,
    user: {
      id: session.user.id,
      displayName: session.user.displayName,
      tenantName: session.user.tenantName,
      role: session.user.role,
      email: session.user.email,
      // `scope` dipakai oleh platform admin console (/home) untuk memastikan
      // sesi ini adalah admin platform, bukan sesi tenant.
      scope: session.user.scope,
    },
  });
}
