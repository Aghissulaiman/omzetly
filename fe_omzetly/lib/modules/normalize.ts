/** Normalisasi shape respons list backend ke array rows.
 *  Handles berbagai format respons:
 *  - { data: T[] } -> ambil data langsung
 *  - { rows: T[] } -> ambil rows
 *  - { items: T[] } -> ambil items
 *  - { results: T[] } -> ambil results
 *  - { data: T } (single object) -> wrap dalam array
 *  - { row: T } (single object) -> wrap dalam array
 *  - Respons yang sudah berformat array langsung -> kembalikan sebagai-is (dengan casting)
 */
export function normalizeListResponse<T>(
  response: T[] | Record<string, unknown> | null | undefined,
): T[] {
  // Jika sudah array, kembalikan langsung (biasanya sudah dalam format yang benar)
  if (Array.isArray(response)) {
    return response as T[];
  }

  if (!response) return [];

  // Coba ambil dari data array jika tersedia
  const data = (response as Record<string, unknown>).data;
  if (Array.isArray(data)) {
    return data as T[];
  }
  if (!Array.isArray(data) && data !== null && data !== undefined) {
    // Single object wrapped as one row
    return [data as T];
  }

  // Coba ambil dari rows, items, results
  const r = response as Record<string, unknown>;
  if (Array.isArray(r.rows)) return r.rows as T[];
  if (Array.isArray(r.items)) return r.items as T[];
  if (Array.isArray(r.results)) return r.results as T[];

  // Fallback: coba ambil nilai apa saja yang terlihat seperti array
  for (const key of Object.keys(r) as (keyof Record<string, unknown>)[]) {
    const value = r[key];
    if (Array.isArray(value) && value.length > 0) {
      return value as T[];
    }
  }

  return [];
}
