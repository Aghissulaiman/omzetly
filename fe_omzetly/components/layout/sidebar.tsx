"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LayersIcon } from "@/components/ui";
import { cn } from "@/lib/cn";
import { isGroupActive, isItemActive, navGroups, type NavGroup } from "./nav-config";

function ChevronIcon({ open, className }: { open: boolean; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("h-4 w-4 transition-transform duration-200", open && "rotate-180", className)}
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

function GroupIcon({ id, className }: { id: string; className?: string }) {
  const common = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
    className: cn("h-4 w-4", className),
  };

  switch (id) {
    case "utama":
      return (
        <svg {...common}>
          <path d="M3 10.5 12 3l9 7.5" />
          <path d="M5 9.5V21h14V9.5" />
        </svg>
      );
    case "penjualan":
      return (
        <svg {...common}>
          <path d="M3 17l6-6 4 4 8-8" />
          <path d="M15 7h6v6" />
        </svg>
      );
    case "master-data":
      return (
        <svg {...common}>
          <path d="M3 7l9-4 9 4-9 4z" />
          <path d="M3 7v10l9 4 9-4V7" />
          <path d="M12 11v10" />
        </svg>
      );
    case "operasional":
      return (
        <svg {...common}>
          <path d="M9 6h11M9 12h11M9 18h11" />
          <path d="M4 6h.01M4 12h.01M4 18h.01" />
        </svg>
      );
    case "laporan":
      return (
        <svg {...common}>
          <path d="M4 20h16" />
          <path d="M7 16V9" />
          <path d="M12 16V5" />
          <path d="M17 16v-7" />
        </svg>
      );
    case "traceability":
      return (
        <svg {...common}>
          <path d="M12 3l8 3v5c0 5-3.4 8.7-8 10-4.6-1.3-8-5-8-10V6z" />
          <path d="M9 12l2 2 4-4" />
        </svg>
      );
    case "pengaturan":
      return (
        <svg {...common}>
          <path d="M12 15.5a3.5 3.5 0 100-7 3.5 3.5 0 000 7z" />
          <path d="M19 12a7 7 0 00-.1-1l2.1-1.6-1.5-2.6-2.5 1a7 7 0 00-1.7-1l-.4-2.6h-3l-.4 2.6a7 7 0 00-1.7 1l-2.5-1-1.5 2.6L5.1 11a7 7 0 000 2l-2.1 1.6 1.5 2.6 2.5-1a7 7 0 001.7 1l.4 2.6h3l.4-2.6a7 7 0 001.7-1l2.5 1 1.5-2.6L18.9 13a7 7 0 00.1-1z" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8" />
        </svg>
      );
  }
}

function NavGroupItem({
  group,
  pathname,
  open,
  onToggle,
  onNavigate,
}: {
  group: NavGroup;
  pathname: string;
  open: boolean;
  onToggle: () => void;
  onNavigate?: () => void;
}) {
  const active = isGroupActive(group, pathname);

  return (
    <div className="rounded-xl">
      <button
        type="button"
        onClick={onToggle}
        className={cn(
          "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors",
          active
            ? "bg-brand-50 text-brand-800"
            : "text-slate-700 hover:bg-slate-50 hover:text-slate-950",
        )}
        aria-expanded={open}
        aria-controls={`nav-group-${group.id}`}
      >
        <span
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
            active ? "bg-brand-100 text-brand-700" : "bg-slate-100 text-slate-500",
          )}
        >
          <GroupIcon id={group.id} />
        </span>
        <span className="min-w-0 flex-1 truncate">{group.title}</span>
        <span className="flex items-center gap-2">
          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-slate-500">
            {group.items.length}
          </span>
          <ChevronIcon open={open} className="text-slate-400" />
        </span>
      </button>

      {open ? (
        <div
          id={`nav-group-${group.id}`}
          className="mt-1 space-y-0.5 pl-11 pr-1"
        >
          {group.items.map((item) => {
            const itemActive = isItemActive(item.href, pathname);
            return (
              <Link
                key={item.href}
                href={item.href as never}
                onClick={onNavigate}
                className={cn(
                  "flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors",
                  itemActive
                    ? "bg-brand-600 font-medium text-white shadow-sm shadow-brand-600/20"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
                )}
                aria-current={itemActive ? "page" : undefined}
              >
                <span
                  className={cn(
                    "h-1.5 w-1.5 shrink-0 rounded-full",
                    itemActive ? "bg-white/80" : "bg-slate-300",
                  )}
                />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => ({
    utama: true,
    penjualan: true,
  }));

  function toggle(id: string, current: boolean) {
    setOpenGroups((prev) => ({ ...prev, [id]: !current }));
  }

  return (
    <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Navigasi aplikasi">
      <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
        Menu
      </p>
      {navGroups.map((group) => (
        <NavGroupItem
          key={group.id}
          group={group}
          pathname={pathname}
          open={openGroups[group.id] ?? isGroupActive(group, pathname)}
          onToggle={() =>
            toggle(
              group.id,
              openGroups[group.id] ?? isGroupActive(group, pathname),
            )
          }
          onNavigate={onNavigate}
        />
      ))}
    </nav>
  );
}

function SidebarBrand() {
  return (
    <div className="flex items-center gap-3 px-5 py-5">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm shadow-brand-600/20">
        <LayersIcon className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-bold tracking-tight text-slate-950">Omzetly</p>
        <p className="truncate text-xs text-slate-500">Workspace usaha</p>
      </div>
    </div>
  );
}

function SidebarFooter() {
  return (
    <div className="border-t border-slate-100 px-5 py-4">
      <div className="rounded-xl bg-slate-50 px-3 py-3">
        <p className="text-xs font-medium text-slate-700">Butuh bantuan?</p>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          Pilih kategori menu, lalu buka modul yang ingin dikelola.
        </p>
      </div>
    </div>
  );
}

export function Sidebar() {
  return (
    <aside className="sticky top-0 w-72 shrink-0 flex-col border-r border-slate-200 bg-white overflow-hidden lg:flex">
      <SidebarBrand />
      <div className="border-t border-slate-100" />
      <SidebarNav />
      <SidebarFooter />
    </aside>
  );
}

export function MobileSidebar({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const pathname = usePathname();

  useEffect(() => {
    onClose();
    // close on route change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  return (
    <div className={cn("lg:hidden", open ? "" : "pointer-events-none")}>
      <div
        className={cn(
          "fixed inset-0 z-40 bg-slate-900/40 transition-opacity duration-200",
          open ? "opacity-100" : "opacity-0",
        )}
        aria-hidden="true"
        onClick={onClose}
      />
      <aside
        id="mobile-sidebar"
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[min(20rem,calc(100vw-3rem))] flex-col border-r border-slate-200 bg-white shadow-xl transition-transform duration-200",
          open ? "translate-x-0" : "-translate-x-full",
        )}
        aria-label="Menu navigasi"
        aria-hidden={!open}
      >
        <div className="flex items-center justify-between gap-3 pr-3">
          <SidebarBrand />
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="Tutup menu"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <div className="border-t border-slate-100" />
        <SidebarNav onNavigate={onClose} />
        <SidebarFooter />
      </aside>
    </div>
  );
}
