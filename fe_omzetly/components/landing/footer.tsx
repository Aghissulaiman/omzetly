import { LayersIcon } from "@/components/ui";

export function LandingFooter() {
  return (
    <footer className="border-t border-slate-200 py-8">
      <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
            <LayersIcon className="h-4 w-4" />
          </span>
          <span className="text-sm font-bold text-slate-950">Omzetly</span>
        </div>
        <p className="text-xs text-slate-500">
          Aplikasi manajemen usaha untuk tim Indonesia.
        </p>
      </div>
    </footer>
  );
}
