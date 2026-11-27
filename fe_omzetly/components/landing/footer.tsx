import { LayersIcon } from "@/components/ui";

export function LandingFooter() {
  return (
    <footer className="border-t border-zinc-200 py-8 dark:border-zinc-800">
      <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white">
            <LayersIcon className="h-4 w-4" />
          </span>
          <span className="text-sm font-bold text-zinc-950 dark:text-white">Omzetly</span>
        </div>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          Aplikasi manajemen usaha untuk tim Indonesia.
        </p>
      </div>
    </footer>
  );
}
