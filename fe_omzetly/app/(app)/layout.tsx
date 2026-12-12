import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { SessionCheckScreen } from "@/components/layout/session-check-screen";
import { toAdminRole } from "@/components/layout/nav-config";
import { verifyPlatformSession } from "@/lib/auth/session-verify";
import { readPlatformSession } from "@/lib/session";

/**
 * Seluruh shell admin berada di dalam boundary ini. Sebelum sesi terbukti
 * valid, yang dikirim ke browser hanya <SessionCheckScreen /> — tidak ada
 * sidebar, header, menu, atau HTML console admin sama sekali.
 */
async function ProtectedShell({ children }: { children: ReactNode }) {
  const session = await readPlatformSession();
  if (!session) redirect("/login");

  // Fail-closed: console admin hanya dirender setelah backend mengonfirmasi
  // token. Jika backend tidak bisa dihubungi, user diarahkan ke /login alih-
  // alih melihat shell admin dengan sesi yang belum terverifikasi.
  const verification = await verifyPlatformSession(session);
  if (verification !== "valid") redirect("/login");

  return (
    <AppShell
      role={toAdminRole(session.user.role)}
      user={{
        displayName: session.user.displayName,
        tenantName: session.user.tenantName,
        role: session.user.role,
      }}
    >
      {children}
    </AppShell>
  );
}

export default function ApplicationLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<SessionCheckScreen />}>
      <ProtectedShell>{children}</ProtectedShell>
    </Suspense>
  );
}
