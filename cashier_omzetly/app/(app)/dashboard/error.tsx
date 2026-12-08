"use client";

import { AlertTriangleIcon, Button } from "@/components/ui";

export default function HomeError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-4 rounded-2xl border border-rose-200 bg-white p-8 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
        <AlertTriangleIcon className="h-6 w-6" />
      </span>
      <div>
        <h2 className="text-lg font-semibold text-slate-950">
          Dashboard gagal dimuat
        </h2>
        <p className="mt-1 text-sm text-slate-500">{error.message}</p>
      </div>
      <Button onClick={reset}>Coba lagi</Button>
    </div>
  );
}
