import { notFound, redirect } from "next/navigation";
import { ButtonLink, Card, CardContent } from "@/components/ui";
import { fetchResourceItem, fetchResourceList } from "@/lib/api/resources";
import type { ResourceConfig } from "@/lib/modules/types";
import { resourceByKey } from "@/lib/modules/generated";
import { readPlatformSession } from "@/lib/session";
import { ModuleHeader } from "./module-header";
import { ResourceManager } from "./resource-manager";
import { TenantProfile } from "./tenant-profile";

type LoadResult =
  | { rows: Record<string, unknown>[]; meta?: { total?: number; totalPages?: number; page?: number } }
  | { item: Record<string, unknown> }
  | { error: string };

/**
 * `/tenants/me` adalah satu-satunya resource yang mengembalikan objek tunggal,
 * bukan daftar. Endpoint ini ditampilkan lewat `TenantProfile`, bukan tabel.
 */
function isSingleResource(config: ResourceConfig): boolean {
  return config.path === "/tenants/me";
}

async function loadResource(config: ResourceConfig, token: string): Promise<LoadResult> {
  try {
    if (isSingleResource(config)) {
      return { item: await fetchResourceItem(config, token) };
    }
    return await fetchResourceList(config, token);
  } catch {
    return { error: "Tidak dapat memuat data dari backend." };
  }
}

export async function ModuleLoader({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const config = resourceByKey.get(key);
  if (!config) notFound();

  const session = await readPlatformSession();
  if (!session) redirect("/login");

  const result = await loadResource(config, session.accessToken);

  if ("error" in result) {
    return (
      <Card>
        <CardContent className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-lg font-semibold text-slate-950">
              {config.label} belum dapat dimuat
            </h1>
            <p className="text-sm text-slate-500">
              Pastikan backend Omzetly berjalan dan akun Anda memiliki akses.
            </p>
          </div>
          <ButtonLink href="/home" size="sm">
            Kembali ke dashboard
          </ButtonLink>
        </CardContent>
      </Card>
    );
  }

  if ("item" in result) {
    return (
      <div className="space-y-6">
        <ModuleHeader config={config} />
        <TenantProfile config={config} initial={result.item} />
      </div>
    );
  }

  return (
    <ResourceManager
      config={config}
      initialRows={result.rows}
      initialMeta={result.meta ?? undefined}
    />
  );
}
