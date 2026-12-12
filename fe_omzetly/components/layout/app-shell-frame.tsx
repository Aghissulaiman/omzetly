"use client";

import { Suspense, useState, type ReactNode } from "react";
import { Menu } from "lucide-react";
import { MobileSidebar, Sidebar } from "./sidebar";
import type { AdminRole } from "./nav-config";

function SidebarFallback() {
  return (
    <aside className="sticky top-0 z-30 hidden h-screen w-72 shrink-0 border-r border-slate-200 bg-white lg:flex" />
  );
}

export function AppShellFrame({
  children,
  sessionMenu,
  role,
}: {
  children: ReactNode;
  sessionMenu: ReactNode;
  role: AdminRole;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-950">
      <div className="flex min-h-screen">
        <Suspense fallback={<SidebarFallback />}>
          <Sidebar role={role} />
        </Suspense>
        <Suspense fallback={null}>
          <MobileSidebar open={mobileOpen} onClose={() => setMobileOpen(false)} role={role} />
        </Suspense>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 lg:hidden"
                aria-label="Buka menu navigasi"
                aria-expanded={mobileOpen}
                aria-controls="mobile-sidebar"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">
                  Console admin
                </p>
                <p className="text-xs text-slate-500">Platform Omzetly</p>
              </div>
            </div>

            {sessionMenu}
          </header>

          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <div className="mx-auto w-full max-w-[1600px]">{children}</div>
          </main>
        </div>
      </div>
    </div>
  );
}
