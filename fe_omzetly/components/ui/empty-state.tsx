import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function EmptyState({
  title,
  description,
  icon,
  className,
}: {
  title: string;
  description?: string;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-200 px-4 py-10 text-center dark:border-zinc-700",
        className,
      )}
    >
      {icon ? <div className="text-emerald-600 dark:text-emerald-400">{icon}</div> : null}
      <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{title}</p>
      {description ? (
        <p className="max-w-sm text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
          {description}
        </p>
      ) : null}
    </div>
  );
}
