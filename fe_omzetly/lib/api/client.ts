import { BACKEND_API_URL } from "@/lib/env";
import type { ApiEnvelope } from "./types";

export class BackendApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = "BackendApiError";
  }
}

type RequestOptions = {
  method?: string;
  body?: unknown;
  token?: string;
  query?: Record<string, string | number | undefined>;
  headers?: Record<string, string>;
};

export async function backendEnvelope<T>(
  path: string,
  options: RequestOptions = {},
): Promise<ApiEnvelope<T>> {
  const url = new URL(`${BACKEND_API_URL}${path}`);
  for (const [key, value] of Object.entries(options.query ?? {})) {
    if (value !== undefined && value !== "") url.searchParams.set(key, String(value));
  }

  const response = await fetch(url, {
    method: options.method ?? "GET",
    headers: {
      Accept: "application/json",
      ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      ...(options.headers ?? {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    cache: "no-store",
  });

  const payload = (await response.json().catch(() => null)) as ApiEnvelope<T> | null;

  if (!response.ok || !payload?.success) {
    throw new BackendApiError(
      payload?.error?.message ?? `Backend mengembalikan HTTP ${response.status}`,
      response.status,
      payload?.error?.code,
    );
  }

  return payload;
}

export async function backendRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  return (await backendEnvelope<T>(path, options)).data;
}
