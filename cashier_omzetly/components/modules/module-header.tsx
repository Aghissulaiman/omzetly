import { Badge, ButtonLink } from "@/components/ui";
import type { ResourceConfig } from "@/lib/modules/types";

export function ModuleHeader({ config }: { config: ResourceConfig }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between sm:gap-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            {config.label}
          </h1>
          <Badge tone={config.kind === "crud" ? "success" : "info"}>
            {config.kind === "crud" ? "Dapat dikelola" : "Laporan"}
          </Badge>
        </div>
        <p className="mt-1 text-sm text-slate-500">{config.description}</p>
      </div>
      <ButtonLink href="/dashboard" variant="secondary" size="sm" className="w-full sm:w-auto">
        Kembali ke dashboard
      </ButtonLink>
    </div>
  );
}
