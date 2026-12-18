import { notFound, redirect } from "next/navigation";
import { ButtonLink, Card, CardContent } from "@/components/ui";
import {
  hasFeatureAccess,
  hasFeatureCatalog,
  hasPlanAccess,
  navRequirementForPath,
  type PlanCode,
} from "@/components/layout/nav-config";
import { BackendApiError, backendRequest } from "@/lib/api/client";
import { fetchResourceList } from "@/lib/api/resources";
import type { ResourceConfig } from "@/lib/modules/types";
import { resourceByKey } from "@/lib/modules/registry";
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

  const requirement = navRequirementForPath(`/modules/${key}`);
  let planCode: PlanCode = "lite";
  let features: string[] = [];
  if (requirement) {
    try {
      const access = await backendRequest<{
        planTier?: string | null;
        features?: string[] | null;
      }>("/tenants/me/features", { token: session.accessToken });
      planCode = access.planTier === "advance" ? "advance" : "lite";
      features = Array.isArray(access.features) ? access.features : [];
    } catch (error) {
      if (error instanceof BackendApiError && error.status === 401) {
        redirect("/api/auth/logout?next=/login");
      }
    }

    const planOk = hasFeatureCatalog(features)
      ? hasFeatureAccess(features, requirement.feature)
      : hasPlanAccess(planCode, requirement.minPlan);

    if (!planOk) {
      return (
        <Card>
          <CardContent className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-lg font-semibold text-slate-950">
                {config.label} tidak termasuk paket Anda
              </h1>
              <p className="text-sm text-slate-500">
                Modul ini belum termasuk paket langganan aktif Anda. Buka
                Keanggotaan di sidebar untuk melihat atau mengubah paket.
              </p>
            </div>
            <ButtonLink href="/subscription" size="sm">
              Buka keanggotaan
            </ButtonLink>
          </CardContent>
        </Card>
      );
    }
  }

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
          <ButtonLink href="/dashboard" size="sm">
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
      features={features}
    />
  );
}
