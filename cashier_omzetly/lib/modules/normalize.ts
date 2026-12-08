/**
 * Normalizes a backend payload into an array of rows.
 *
 * Most list endpoints return an array, but a few "detail"/view endpoints
 * (for example `/tenants/me`) return a single object. Some integrations also
 * wrap the list in `rows`, `items`, `results`, or `data`. Rendering code can
 * then always safely call `.map()`.
 */
export function normalizeRows<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];

  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    for (const key of ["rows", "items", "results", "data"]) {
      if (Array.isArray(record[key])) return record[key] as T[];
    }
    return [data as T];
  }

  return [];
}
