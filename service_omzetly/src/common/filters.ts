/** Keeps only the declared filter keys; pagination parameters stay in `pagination`. */
export function pickFilters(
  query: Record<string, unknown>,
  keys: readonly string[],
): Record<string, unknown> {
  return Object.fromEntries(
    keys.filter((key) => query[key] !== undefined).map((key) => [key, query[key]]),
  );
}
