import { Suspense, type ReactNode } from "react";
import { Skeleton } from "@/components/ui";
import { AppShellFrame } from "./app-shell-frame";
import { SessionMenu } from "./session-menu";

function SessionMenuFallback() {
  return (
    <div className="flex items-center gap-3">
      <Skeleton className="hidden h-9 w-28 sm:block" />
      <Skeleton className="h-9 w-9 rounded-full" />
      <Skeleton className="hidden h-6 w-16 rounded-full sm:block" />
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <AppShellFrame
      sessionMenu={
        <Suspense fallback={<SessionMenuFallback />}>
          <SessionMenu />
        </Suspense>
      }
    >
      {children}
    </AppShellFrame>
  );
}
