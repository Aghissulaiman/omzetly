import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { SessionCheckScreen } from "@/components/layout/session-check-screen";
import { toAdminRole } from "@/components/layout/nav-config";
import { hasUsableRefreshToken, isAccessTokenExpired } from "@/lib/auth/session-cookie";
import { refreshPlatformSession } from "@/lib/auth/refresh-session";
import { verifyPlatformSession } from "@/lib/auth/session-verify";
import { readPlatformSession, saveSession } from "@/lib/session";

/**
 * Seluruh shell admin berada di dalam boundary ini. Sebelum sesi terbukti
 * valid, yang dikirim ke browser hanya <SessionCheckScreen /> — tidak ada
 * sidebar, header, menu, atau HTML console admin sama sekali.
 */
async function ProtectedShell({ children }: { children: ReactNode }) {
  let session = await readPlatformSession();
  if (!session) redirect("/login");

  // Jika access token expired, coba refresh dulu (proxy biasanya sudah
  // menangani ini, tapi ini menjaga kasus stale cookie / render langsung).
  if (isAccessTokenExpired(session.accessToken) && hasUsableRefreshToken(session)) {
    const refreshed = await refreshPlatformSession(session);
    if (refreshed) {
      try {
        await saveSession(refreshed, true);
      } catch {
        // saveSession bisa gagal di konteks render tertentu; tetap pakai token baru.
      }
      session = refreshed;
    } else {
      redirect("/api/auth/logout?next=/login");
    }
  }

  // Fail-closed: console admin hanya dirender setelah backend mengonfirmasi
  // token. Jika backend tidak bisa dihubungi, user diarahkan ke /login alih-
  // alih melihat shell admin dengan sesi yang belum terverifikasi.
  const verification = await verifyPlatformSession(session);
  if (verification !== "valid") {
    // Jangan loop login<->home karena cookie expired; bersihkan sesi.
    redirect("/api/auth/logout?next=/login");
  }

  const platformRole = session.user.platformRole ?? session.user.role;

  return (
    <AppShell
      role={toAdminRole(platformRole)}
      user={{
        displayName: session.user.displayName,
        tenantName: session.user.tenantName,
        role: platformRole,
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
