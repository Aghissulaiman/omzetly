export type ApiErrorShape = { error?: { message?: string; code?: string } };

let redirecting = false;

/**
 * Client-side fallback for an expired/invalid backend session. The server
 * cookie can still exist while the access token has expired, so a 401 from
 * the backend must clear that cookie *before* going to /login. Otherwise the
 * login page reads the stale cookie, considers the user authenticated, and
 * sends them straight back to the page that just returned 401 — an infinite
 * /login <-> protected-page loop.
 */
export function redirectToLogin(): void {
  if (typeof window === "undefined" || redirecting) return;
  if (window.location.pathname === "/login") return;

  redirecting = true;

  const url = new URL("/login", window.location.origin);
  const next = `${window.location.pathname}${window.location.search}`;
  if (next !== "/login") url.searchParams.set("next", next);

  const goToLogin = () => {
    window.location.replace(url.toString());
  };

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 1_500);

    void fetch("/api/auth/session", {
      method: "DELETE",
      credentials: "include",
      cache: "no-store",
      keepalive: true,
      signal: controller.signal,
    })
      .catch(() => null)
      .finally(() => {
        window.clearTimeout(timer);
        goToLogin();
      });
  } catch {
    goToLogin();
  }
}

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

  if (response.status === 401) {
    redirectToLogin();
    throw new Error("Sesi sudah berakhir. Silakan masuk kembali.");
  }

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
  return apiRequest<ListEnvelope<T>>(withQuery(proxyPath(path), params));
}
