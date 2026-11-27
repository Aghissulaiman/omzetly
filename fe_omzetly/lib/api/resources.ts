import type { ResourceConfig } from "@/lib/modules/types";
import { backendEnvelope } from "./client";
import type { ApiEnvelope } from "./types";

function reportRange() {
  const to = new Date();
  const from = new Date(to);
  from.setDate(from.getDate() - 29);
  return { fromDate: from.toISOString(), toDate: to.toISOString() };
}

export async function fetchResourceList(
  config: ResourceConfig,
  token: string,
  options: { page?: number; limit?: number; search?: string } = {},
): Promise<{ rows: Record<string, unknown>[]; meta: ApiEnvelope<unknown[]>["meta"] }> {
  const query: Record<string, string | number> = {
    page: options.page ?? 1,
    limit: options.limit ?? 20,
  };
  if (options.search) query.search = options.search;
  if (config.path.startsWith("/reports/")) Object.assign(query, reportRange());

  const envelope = await backendEnvelope<Record<string, unknown>[]>(config.path, { token, query });
  return { rows: envelope.data ?? [], meta: envelope.meta };
}
