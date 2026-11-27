import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { SessionMenu } from "./session-menu";

export function Topbar() {
  return (
    <header className="sticky top-0 z-10 flex h-16 items-center justify-between gap-4 border-b border-zinc-200 bg-white/80 px-4 backdrop-blur sm:px-8 lg:px-10 dark:border-zinc-800 dark:bg-zinc-950/80">
      <div>
        <p className="text-xs font-medium uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
          Omzetly Workspace
        </p>
        <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Ringkasan bisnis</p>
      </div>
      <Suspense
        fallback={
          <div className="flex items-center gap-3">
            <Skeleton className="h-9 w-28" />
            <Skeleton className="h-9 w-9 rounded-full" />
          </div>
        }
      >
        <SessionMenu />
      </Suspense>
    </header>
  );
}
