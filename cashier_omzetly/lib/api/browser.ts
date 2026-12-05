export type ApiError = { message?: string; code?: string };

export type ApiEnvelope<T> = {
  success: boolean;
  data: T;
  meta?: { page?: number; limit?: number; total?: number; totalPages?: number };
  error?: ApiError;
};

export async function apiGet<T>(path: string): Promise<ApiEnvelope<T>> {
  const res = await fetch(`/api/backend${path}`, { cache: "no-store" });
  const payload = (await res.json().catch(() => null)) as ApiEnvelope<T> | null;
  if (!res.ok || !payload?.success) {
    throw new Error(payload?.error?.message ?? `Request gagal (${res.status})`);
  }
  return payload;
}

export async function apiSend<T>(path: string, method: string, body?: unknown): Promise<ApiEnvelope<T>> {
  const res = await fetch(`/api/backend${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const payload = (await res.json().catch(() => null)) as ApiEnvelope<T> | null;
  if (!res.ok || !payload?.success) {
    throw new Error(payload?.error?.message ?? `Request gagal (${res.status})`);
  }
  return payload;
}
