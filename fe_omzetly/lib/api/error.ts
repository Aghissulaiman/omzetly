type UnknownRecord = Record<string, unknown>;

function readMessage(value: unknown): string | undefined {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed ? trimmed : undefined;
  }

  if (value && typeof value === "object") {
    const message = (value as UnknownRecord).message;
    if (typeof message === "string" && message.trim()) return message;
  }

  return undefined;
}

/**
 * Membaca pesan error dari beragam bentuk respons API.
 *
 * Mendukung `{ error: { message } }`, `{ error: "..." }`, dan `{ message }`
 * agar tidak pernah menampilkan "[object Object]" ke pengguna.
 */
export function readApiErrorMessage(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== "object") return fallback;

  const record = payload as UnknownRecord;

  return (
    readMessage(record.error) ??
    readMessage(record.message) ??
    fallback
  );
}
