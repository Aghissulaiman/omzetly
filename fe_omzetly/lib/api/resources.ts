import { connection } from "next/server";
import type { ResourceConfig } from "@/lib/modules/types";
import { backendEnvelope } from "./client";
import type { ApiEnvelope } from "./types";
import { normalizeListResponse } from "../modules/normalize";

function toDateOnly(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function reportRange() {
  const to = new Date();
  const from = new Date(to);
  from.setDate(from.getDate() - 29);
  return { fromDate: toDateOnly(from), toDate: toDateOnly(to) };
}

export async function fetchResourceList(
  config: ResourceConfig,
  token: string,
  options: { page?: number; limit?: number; search?: string } = {},
): Promise<{ rows: Record<string, unknown>[]; meta: ApiEnvelope<unknown[]>["meta"] }> {
  // Data ini selalu per-request (session + `cache: "no-store"`). Tanpa ini,
  // `new Date()` di reportRange() dievaluasi saat prerender dan memicu
  // error "blocking-prerender-current-time" pada Cache Components.
  await connection();

  const query: Record<string, string | number> = {
    page: options.page ?? 1,
    limit: options.limit ?? 20,
  };
  if (options.search) query.search = options.search;
  if (config.path.startsWith("/reports/")) Object.assign(query, reportRange());

  const envelope = await backendEnvelope<Record<string, unknown>[]>(config.path, { token, query });
  return { rows: normalizeListResponse(envelope.data), meta: envelope.meta };
}

/**
 * Mengambil satu resource tunggal (contoh: `/tenants/me`).
 *
 * Endpoint seperti `/tenants/me` mengembalikan satu objek, bukan list, sehingga
 * tidak bisa dibaca lewat `normalizeListResponse` tanpa kehilangan bentuk asli
 * objeknya (mis. untuk halaman profil tenant).
 */
export async function fetchResourceItem(
  config: ResourceConfig,
  token: string,
): Promise<Record<string, unknown>> {
  await connection();

  const envelope = await backendEnvelope<Record<string, unknown>>(config.path, { token });
  return envelope.data ?? {};
}
