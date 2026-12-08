import { Badge, ButtonLink } from "@/components/ui";
import type { ResourceConfig } from "@/lib/modules/types";

export function ModuleHeader({ config }: { config: ResourceConfig }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            {config.label}
          </h1>
          <Badge tone={config.kind === "crud" ? "success" : "info"}>
            {config.kind === "crud" ? "Dapat dikelola" : "Laporan"}
          </Badge>
        </div>
        <p className="mt-1 text-sm text-slate-500">{config.description}</p>
      </div>
      <ButtonLink href="/dashboard" variant="secondary" size="sm">
        Kembali ke dashboard
      </ButtonLink>
    </div>
  );
}
