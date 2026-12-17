"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AiAssistant } from "@/components/ai/ai-assistant";
import { canAccessPath, type PlanCode, type TenantRole } from "./nav-config";
import { MobileSidebar, Sidebar } from "./sidebar";

function MenuIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

export function AppShellFrame({
  children,
  sessionMenu,
  planCode,
  role,
  features = [],
}: {
  children: ReactNode;
  sessionMenu: ReactNode;
  planCode: PlanCode;
  role: TenantRole;
  features?: string[];
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const allowed = canAccessPath({ planCode, role, features }, pathname);

  useEffect(() => {
    if (!allowed) router.replace("/dashboard");
  }, [allowed, router]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-950">
      <div className="flex min-h-screen">
        <Sidebar planCode={planCode} role={role} features={features} />
        <MobileSidebar
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          planCode={planCode}
          role={role}
          features={features}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex flex-wrap h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6 lg:px-10">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 lg:hidden"
                aria-label="Buka menu navigasi"
                aria-expanded={mobileOpen}
                aria-controls="mobile-sidebar"
              >
                <MenuIcon />
              </button>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
                  Omzetly Kasir
                </p>
                <p className="truncate text-sm font-semibold text-slate-900">
                  Aplikasi kasir
                </p>
              </div>
            </div>

            {sessionMenu}
          </header>

          <main className="min-w-0 flex-1 overflow-x-hidden px-4 py-5 sm:px-6 lg:px-10 lg:py-8">
            {allowed ? <div className="min-w-0 w-full">{children}</div> : null}
          </main>
        </div>
      </div>

      <AiAssistant />
    </div>
  );
}
