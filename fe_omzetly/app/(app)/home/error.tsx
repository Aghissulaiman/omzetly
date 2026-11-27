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
    <div className="mx-auto flex max-w-lg flex-col items-center gap-4 rounded-2xl border border-rose-200 bg-white p-8 text-center dark:border-rose-900 dark:bg-zinc-900">
      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
        <AlertTriangleIcon className="h-6 w-6" />
      </span>
      <div>
        <h2 className="text-lg font-semibold text-zinc-950 dark:text-white">
          Dashboard gagal dimuat
        </h2>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{error.message}</p>
      </div>
      <Button onClick={reset}>Coba lagi</Button>
    </div>
  );
}
