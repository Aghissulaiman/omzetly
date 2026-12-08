import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { readSession } from "@/lib/session";

function ProtectedFallback() {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-4" aria-busy="true">
      <div className="h-8 w-56 animate-pulse rounded-lg bg-slate-100" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-28 animate-pulse rounded-2xl bg-slate-100" />
        ))}
      </div>
      <div className="h-72 animate-pulse rounded-2xl bg-slate-100" />
    </div>
  );
}

/**
 * Reads the session on every request. With Cache Components enabled this must
 * live inside a `<Suspense>` boundary so the rest of the layout can prerender.
 */
async function SessionGuard({ children }: { children: ReactNode }) {
  const session = await readSession();
  if (!session) redirect("/login");
  return children;
}

export default function ApplicationLayout({ children }: { children: ReactNode }) {
  return (
    <AppShell>
      <Suspense fallback={<ProtectedFallback />}>
        <SessionGuard>{children}</SessionGuard>
      </Suspense>
    </AppShell>
  );
}
