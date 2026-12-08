/**
 * Tahun copyright dibaca sekali saat build lalu di-cache.
 *
 * Dengan Cache Components, `new Date()` tidak boleh dievaluasi saat
 * prerender tanpa penanganan eksplisit.
 */
export async function getCopyrightYear(): Promise<number> {
  "use cache";
  return new Date().getFullYear();
}
