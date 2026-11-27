import {
  AlertTriangleIcon,
  Badge,
  ButtonLink,
  Card,
  CardContent,
  ShieldCheckIcon,
} from "@/components/ui";
import { getDashboardData } from "@/lib/api/dashboard";
import type { DashboardData } from "@/lib/api/types";
import { readSession, type Session } from "@/lib/session";
import { AuthNotice } from "./auth-notice";
import { LowStockAlerts } from "./low-stock-alerts";
import { QuickActions } from "./quick-actions";
import { RecentSales } from "./recent-sales";
import { RevenueTrend } from "./revenue-trend";
import { StatGrid } from "./stat-grid";
import { TopProducts } from "./top-products";

type DashboardResult = { data: DashboardData } | { error: string };

async function loadDashboard(session: Session): Promise<DashboardResult> {
  try {
    return { data: await getDashboardData(session) };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Tidak dapat menghubungi backend.",
    };
  }
}

function SessionError({ message }: { message: string }) {
  return (
    <Card className="border-rose-200 dark:border-rose-900">
      <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
            <ShieldCheckIcon className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-semibold text-zinc-950 dark:text-white">
              Sesi perlu diperbarui
            </p>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">{message}</p>
          </div>
        </div>
        <ButtonLink href="/login" size="sm">
          Masuk ulang
        </ButtonLink>
      </CardContent>
    </Card>
  );
}

export async function DashboardOverview() {
  const session = await readSession();
  if (!session) return <AuthNotice />;

  const result = await loadDashboard(session);
  if ("error" in result) return <SessionError message={result.error} />;

  const { data } = result;

  return (
    <section id="ringkasan" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-zinc-950 dark:text-white">
            Halo, {data.user.displayName}
          </h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {data.user.tenantName} · {data.periodLabel}
          </p>
        </div>
        <Badge tone="success">Workspace aktif</Badge>
      </div>

      {data.warnings.length > 0 ? (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">Sebagian ringkasan belum tersedia</p>
            <p className="text-xs opacity-80">{data.warnings.join(" ")}</p>
          </div>
        </div>
      ) : null}

      <StatGrid data={data} />

      <div className="grid gap-4 lg:grid-cols-2">
        <RevenueTrend rows={data.daily} />
        <TopProducts rows={data.topProducts} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <RecentSales rows={data.sales} />
        <LowStockAlerts rows={data.lowStock} />
      </div>

      <QuickActions />
    </section>
  );
}
