import { readSession } from "@/lib/session";

export async function GET() {
  const session = await readSession();

  if (!session) {
    return Response.json({ authenticated: false }, { status: 200 });
  }

  return Response.json({
    authenticated: true,
    user: {
      displayName: session.user.displayName,
      tenantName: session.user.tenantName,
      role: session.user.role,
      email: session.user.email,
      onboardingCompleted: session.user.onboardingCompleted ?? true,
    },
  });
}
