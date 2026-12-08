import { apiList, apiRequest, proxyPath } from "./proxy";

/**
 * Helper client-side untuk modul resource.
 *
 * Semua request melewati route proxy `/api/backend/...` agar cookie sesi
 * diteruskan ke backend. Fungsi di sini sengaja tidak melempar error saat
 * response kosong: pemanggil tetap bisa memakai fallback state lokal.
 */

type EnvelopeLike<T> = { success?: boolean; data?: T };

function unwrapData<T>(payload: unknown): T {
  if (
    payload &&
    typeof payload === "object" &&
    Object.prototype.hasOwnProperty.call(payload, "data")
  ) {
    return (payload as EnvelopeLike<T>).data as T;
  }
  return payload as T;
}

export async function clientList<T>(
  path: string,
  params: Record<string, string | number | undefined> = {},
): Promise<T[]> {
  const envelope = await apiList<T>(path, params);
  return Array.isArray(envelope.data) ? envelope.data : [];
}

export async function clientRequest<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const payload = await apiRequest<unknown>(proxyPath(path), {
    cache: "no-store",
    ...init,
    headers: {
      Accept: "application/json",
      ...(init?.body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(init?.headers ?? {}),
    },
  });

  return unwrapData<T>(payload);
}

export function clientCreate<T>(
  path: string,
  body: Record<string, unknown>,
): Promise<T> {
  return clientRequest<T>(path, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function clientUpdate<T>(
  path: string,
  id: string,
  body: Record<string, unknown>,
): Promise<T> {
  return clientRequest<T>(`${path}/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function clientDelete(path: string, id: string): Promise<unknown> {
  return clientRequest<unknown>(`${path}/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
