"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LayersIcon } from "@/components/ui";
import { cn } from "@/lib/cn";
import { isGroupActive, isItemActive, navGroups, type NavGroup } from "./nav-config";

function ChevronIcon({ open, className }: { open: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn("h-4 w-4 transition-transform duration-200", open && "rotate-180", className)}>
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

function CollapseIcon({ collapsed }: { collapsed: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
      {collapsed ? <path d="M9 6l6 6-6 6" /> : <path d="M15 6l-6 6 6 6" />}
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
      return (<svg {...common}><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /></svg>);
    case "penjualan":
      return (<svg {...common}><path d="M3 17l6-6 4 4 8-8" /><path d="M15 7h6v6" /></svg>);
    case "master-data":
      return (<svg {...common}><path d="M3 7l9-4 9 4-9 4z" /><path d="M3 7v10l9 4 9-4V7" /><path d="M12 11v10" /></svg>);
    default:
      return (<svg {...common}><circle cx="12" cy="12" r="8" /></svg>);
  }
}

function NavGroupItem({
  group, pathname, open, onToggle, onNavigate, collapsed,
}: {
  group: NavGroup; pathname: string; open: boolean; onToggle: () => void; onNavigate?: () => void; collapsed: boolean;
}) {
  const active = isGroupActive(group, pathname);

  if (collapsed) {
    return (
      <div className="space-y-1">
        {group.items.map((item) => {
          const itemActive = isItemActive(item.href, pathname);
          return (
            <Link
              key={item.href}
              href={item.href as never}
              onClick={onNavigate}
              title={item.label}
              className={cn(
                "mx-auto flex h-10 w-10 items-center justify-center rounded-xl text-xs font-semibold transition-colors",
                itemActive ? "bg-brand-600 text-white shadow-sm shadow-brand-600/20" : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900",
              )}
              aria-current={itemActive ? "page" : undefined}
            >
              {item.label.slice(0, 2).toUpperCase()}
            </Link>
          );
        })}
      </div>
    );
  }

  return (
    <div className="rounded-xl">
      <button
        type="button"
        onClick={onToggle}
        className={cn(
          "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors",
          active ? "bg-brand-50 text-brand-800" : "text-slate-700 hover:bg-slate-50 hover:text-slate-950",
        )}
        aria-expanded={open}
        aria-controls={`nav-group-${group.id}`}
      >
        <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", active ? "bg-brand-100 text-brand-700" : "bg-slate-100 text-slate-500")}>
          <GroupIcon id={group.id} />
        </span>
        <span className="min-w-0 flex-1 truncate">{group.title}</span>
        <span className="flex items-center gap-2">
          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-slate-500">{group.items.length}</span>
          <ChevronIcon open={open} className="text-slate-400" />
        </span>
      </button>

      {open ? (
        <div id={`nav-group-${group.id}`} className="mt-1 space-y-0.5 pl-11 pr-1">
          {group.items.map((item) => {
            const itemActive = isItemActive(item.href, pathname);
            return (
              <Link
                key={item.href}
                href={item.href as never}
                onClick={onNavigate}
                className={cn(
                  "flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors",
                  itemActive ? "bg-brand-600 font-medium text-white shadow-sm shadow-brand-600/20" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
                )}
                aria-current={itemActive ? "page" : undefined}
              >
                <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", itemActive ? "bg-white/80" : "bg-slate-300")} />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function SidebarNav({ onNavigate, collapsed }: { onNavigate?: () => void; collapsed: boolean }) {
  const pathname = usePathname();
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => ({ utama: true, penjualan: true, "master-data": true }));

  function toggle(id: string, current: boolean) {
    setOpenGroups((prev) => ({ ...prev, [id]: !current }));
  }

  return (
    <nav className={cn("flex-1 space-y-1 overflow-y-auto py-4", collapsed ? "px-2" : "px-3")} aria-label="Navigasi aplikasi">
      {!collapsed ? <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">Menu</p> : null}
      {navGroups.map((group) => (
        <NavGroupItem
          key={group.id}
          group={group}
          pathname={pathname}
          open={openGroups[group.id] ?? isGroupActive(group, pathname)}
          onToggle={() => toggle(group.id, openGroups[group.id] ?? isGroupActive(group, pathname))}
          onNavigate={onNavigate}
          collapsed={collapsed}
        />
      ))}
    </nav>
  );
}

function SidebarBrand({ collapsed, onToggleCollapse }: { collapsed: boolean; onToggleCollapse?: () => void }) {
  return (
    <div className={cn("flex items-center gap-3 py-5", collapsed ? "flex-col px-2" : "px-5")}>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm shadow-brand-600/20">
        <LayersIcon className="h-5 w-5" />
      </span>
      {!collapsed ? (
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold tracking-tight text-slate-950">Omzetly</p>
          <p className="truncate text-xs text-slate-500">Kasir</p>
        </div>
      ) : null}
      {onToggleCollapse ? (
        <button
          type="button"
          onClick={onToggleCollapse}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-900"
          aria-label={collapsed ? "Perbesar sidebar" : "Kecilkan sidebar"}
          title={collapsed ? "Perbesar sidebar" : "Kecilkan sidebar"}
        >
          <CollapseIcon collapsed={collapsed} />
        </button>
      ) : null}
    </div>
  );
}

function SidebarFooter({ collapsed }: { collapsed: boolean }) {
  if (collapsed) return <div className="border-t border-slate-100 px-2 py-4 text-center text-[10px] text-slate-400">v1</div>;
  return (
    <div className="border-t border-slate-100 px-5 py-4">
      <div className="rounded-xl bg-slate-50 px-3 py-3">
        <p className="text-xs font-medium text-slate-700">Mode Kasir</p>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">Gunakan menu POS untuk transaksi, lalu cek riwayat/stok di menu samping.</p>
      </div>
    </div>
  );
}

export function Sidebar({ collapsed = false, onToggleCollapse }: { collapsed?: boolean; onToggleCollapse?: () => void }) {
  return (
    <aside className={cn("sticky top-0 hidden shrink-0 flex-col border-r border-slate-200 bg-white lg:flex", collapsed ? "w-20 overflow-visible" : "w-72 overflow-hidden")}>
      <div className="relative">
        <SidebarBrand collapsed={collapsed} onToggleCollapse={onToggleCollapse} />
      </div>
      <div className="border-t border-slate-100" />
      <SidebarNav collapsed={collapsed} />
      <SidebarFooter collapsed={collapsed} />
    </aside>
  );
}

export function MobileSidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const pathname = usePathname();

  useEffect(() => {
    onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  return (
    <div className={cn("lg:hidden", open ? "" : "pointer-events-none")}>
      <div className={cn("fixed inset-0 z-40 bg-slate-900/40 transition-opacity duration-200", open ? "opacity-100" : "opacity-0")} aria-hidden="true" onClick={onClose} />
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
          <SidebarBrand collapsed={false} />
          <button type="button" onClick={onClose} className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900" aria-label="Tutup menu">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <div className="border-t border-slate-100" />
        <SidebarNav collapsed={false} onNavigate={onClose} />
        <SidebarFooter collapsed={false} />
      </aside>
    </div>
  );
}
