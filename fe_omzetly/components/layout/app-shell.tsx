import { type ReactNode } from "react";
import { AppShellFrame } from "./app-shell-frame";
import { SessionMenu, type SessionMenuUser } from "./session-menu";
import type { AdminRole } from "./nav-config";

export function AppShell({
  children,
  role,
  user,
}: {
  children: ReactNode;
  role: AdminRole;
  user: SessionMenuUser;
}) {
  return (
    <AppShellFrame
      role={role}
      sessionMenu={<SessionMenu user={user} />}
    >
      {children}
    </AppShellFrame>
  );
}
