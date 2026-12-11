import { BackendApiError, backendRequest } from "@/lib/api/client";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const data = await backendRequest<{ success: boolean; email: string; selectedPlanId?: string | null }>(
      "/onboarding/register/finalize",
      { method: "POST", body },
    );
    return Response.json({ success: true, data });
  } catch (error) {
    const status = error instanceof BackendApiError ? error.status : 500;
    const message = error instanceof Error ? error.message : "Gagal menyelesaikan pendaftaran.";
    return Response.json({ error: { message } }, { status });
  }
}
