import { normalizeRows } from "@/lib/modules/normalize";

export type ApiErrorShape = { error?: { message?: string; code?: string } };

export function proxyPath(path: string): string {
  return `/api/backend/${path.split("/").filter(Boolean).map(encodeURIComponent).join("/")}`;
}

export function withQuery(path: string, params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `${path}?${query}` : path;
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init);
  const payload = (await response.json().catch(() => null)) as
    | (T & ApiErrorShape)
    | ApiErrorShape
    | null;

  if (!response.ok) {
    const error = (payload as ApiErrorShape | null)?.error?.message;
    throw new Error(error ?? `Request gagal (${response.status})`);
  }

  return payload as T;
}

export type ListEnvelope<T> = {
  success: boolean;
  data: T[];
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
  };
};

export async function apiList<T>(
  path: string,
  params: Record<string, string | number | undefined>,
): Promise<ListEnvelope<T>> {
  const payload = await apiRequest<ListEnvelope<T>>(withQuery(proxyPath(path), params));
  return {
    ...payload,
    data: normalizeRows<T>((payload as { data?: unknown }).data),
  };
}
