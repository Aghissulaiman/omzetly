import { notFound, redirect } from "next/navigation";
import { ButtonLink, Card, CardContent } from "@/components/ui";
import { fetchResourceList } from "@/lib/api/resources";
import type { ResourceConfig } from "@/lib/modules/types";
import { resourceByKey } from "@/lib/modules/generated";
import { readSession } from "@/lib/session";
import { ResourceManager } from "./resource-manager";

type LoadResult =
  | { rows: Record<string, unknown>[]; meta?: { total?: number; totalPages?: number; page?: number } }
  | { error: string };

async function loadResource(config: ResourceConfig, token: string): Promise<LoadResult> {
  try {
    return await fetchResourceList(config, token);
  } catch {
    return { error: "Tidak dapat memuat data dari backend." };
  }
}

export async function ModuleLoader({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const config = resourceByKey.get(key);
  if (!config) notFound();

  const session = await readSession();
  if (!session) redirect("/login");

  const result = await loadResource(config, session.accessToken);

  if ("error" in result) {
    return (
      <Card>
        <CardContent className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-lg font-semibold text-zinc-950 dark:text-white">
              {config.label} belum dapat dimuat
            </h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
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

  return (
    <ResourceManager
      config={config}
      initialRows={result.rows}
      initialMeta={result.meta ?? undefined}
    />
  );
}
