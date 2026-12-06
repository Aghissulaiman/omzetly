import { cn } from "@/lib/cn";
import { Button } from "./button";
import { AlertTriangleIcon } from "./icons";

export function ErrorState({
  title = "Gagal memuat data",
  description,
  onRetry,
  retryLabel = "Coba lagi",
  className,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center gap-2 rounded-xl border border-rose-100 bg-rose-50/60 px-4 py-10 text-center",
        className,
      )}
    >
      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-rose-600 ring-1 ring-rose-100">
        <AlertTriangleIcon className="h-5 w-5" />
      </div>
      <p className="text-sm font-semibold text-rose-900">{title}</p>
      {description ? (
        <p className="max-w-md text-xs leading-relaxed text-rose-700">
          {description}
        </p>
      ) : null}
      {onRetry ? (
        <Button variant="secondary" size="sm" onClick={onRetry} className="mt-2">
          {retryLabel}
        </Button>
      ) : null}
    </div>
  );
}
