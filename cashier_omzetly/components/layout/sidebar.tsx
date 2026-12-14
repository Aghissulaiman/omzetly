"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  BarChart3,
  Boxes,
  ChevronDown,
  ChevronLeft,
  CircleDot,
  ClipboardList,
  HelpCircle,
  Layers,
  LayoutDashboard,
  QrCode,
  ReceiptText,
  Settings,
  ShoppingCart,
  Store,
  X,
} from "lucide-react";
import { cn } from "@/lib/cn";
import {
  filterNavGroups,
  isGroupActive,
  isItemActive,
  navGroups,
  type NavGroup,
  type PlanCode,
  type TenantRole,
} from "./nav-config";

const noScrollbar =
  "[scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden";

// ============================================================
// GroupIcon
// ============================================================
function GroupIcon({ id, className }: { id: string; className?: string }) {
  const iconProps = {
    className: cn("h-4 w-4", className),
    strokeWidth: 1.8,
    "aria-hidden": true as const,
  };

  switch (id) {
    case "utama":
      return <LayoutDashboard {...iconProps} />;
    case "kasir":
      return <ShoppingCart {...iconProps} />;
    case "toko":
      return <Store {...iconProps} />;
    case "penjualan":
      return <ReceiptText {...iconProps} />;
    case "laporan":
      return <BarChart3 {...iconProps} />;
    case "master-data":
      return <Boxes {...iconProps} />;
    case "operasional":
      return <ClipboardList {...iconProps} />;
    case "traceability":
      return <QrCode {...iconProps} />;
    case "pengaturan":
      return <Settings {...iconProps} />;
    default:
      return <CircleDot {...iconProps} />;
  }
}

// ============================================================
// NavGroupItem
// ============================================================
function NavGroupItem({
  group,
  pathname,
  collapsed,
  open,
  hovered,
  onHoverChange,
  onToggle,
  onNavigate,
}: {
  group: NavGroup;
  pathname: string;
  collapsed: boolean;
  open: boolean;
  hovered: boolean;
  onHoverChange: (next: boolean) => void;
  onToggle: () => void;
  onNavigate?: () => void;
}) {
  const active = isGroupActive(group, pathname);
  const leaveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [flyoutTop, setFlyoutTop] = useState<number>(80);

  useEffect(() => {
    return () => {
      if (leaveTimeoutRef.current) clearTimeout(leaveTimeoutRef.current);
    };
  }, []);

  const updateFlyoutPosition = () => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    const estimatedHeight = Math.min(
      group.items.length * 40 + 56,
      window.innerHeight * 0.75,
    );
    const clampedTop = Math.min(
      Math.max(rect.top, 12),
      Math.max(12, window.innerHeight - estimatedHeight - 12),
    );
    setFlyoutTop(clampedTop);
  };

  const handleMouseEnter = () => {
    if (!collapsed) return;
    if (leaveTimeoutRef.current) clearTimeout(leaveTimeoutRef.current);
    updateFlyoutPosition();
    onHoverChange(true);
  };

  const handleMouseLeave = () => {
    if (!collapsed) return;
    leaveTimeoutRef.current = setTimeout(() => {
      onHoverChange(false);
    }, 120);
  };

  if (collapsed) {
    return (
      <div
        className="relative flex justify-center"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        <button
          ref={buttonRef}
          type="button"
          onClick={() => {
            updateFlyoutPosition();
            if (group.items.length === 1 && onNavigate) {
              onNavigate();
            } else {
              onHoverChange(!hovered);
            }
          }}
          title={group.title}
          aria-label={group.title}
          aria-expanded={hovered}
          className={cn(
            "flex h-10 w-10 items-center justify-center rounded-xl transition-colors",
            active || hovered
              ? "bg-brand-600 text-white shadow-sm shadow-brand-600/20"
              : "text-slate-600 hover:bg-slate-100 hover:text-slate-950",
          )}
        >
          <GroupIcon id={group.id} />
        </button>

        {hovered && (
          <div
            role="menu"
            aria-label={`Submenu ${group.title}`}
            style={{ top: `${flyoutTop}px` }}
            className={cn(
              "fixed left-[4.75rem] z-[100] max-h-[75vh] w-56 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl ring-1 ring-black/10",
              noScrollbar,
            )}
          >
            <div className="flex items-center justify-between px-3 py-1.5">
              <span className="text-xs font-semibold text-slate-900">
                {group.title}
              </span>
              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-slate-500">
                {group.items.length}
              </span>
            </div>

            <div className="my-1 border-t border-slate-100" />

            <div className="space-y-0.5">
              {group.items.map((item) => {
                const itemActive = isItemActive(item.href, pathname);
                return (
                  <Link
                    key={item.href}
                    href={item.href as never}
                    role="menuitem"
                    onClick={() => {
                      onHoverChange(false);
                      onNavigate?.();
                    }}
                    className={cn(
                      "flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs transition-colors",
                      itemActive
                        ? "bg-brand-600 font-semibold text-white"
                        : "font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-950",
                    )}
                    aria-current={itemActive ? "page" : undefined}
                  >
                    <span
                      className={cn(
                        "h-1.5 w-1.5 shrink-0 rounded-full",
                        itemActive ? "bg-white" : "bg-slate-300",
                      )}
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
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
            active
              ? "bg-brand-100 text-brand-700"
              : "bg-slate-100 text-slate-500",
          )}
        >
          <GroupIcon id={group.id} />
        </span>
        <span className="min-w-0 flex-1 truncate">{group.title}</span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200",
            open && "rotate-180",
          )}
          strokeWidth={1.8}
          aria-hidden="true"
        />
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

// ============================================================
// SidebarNav — di sini filtering paket + role terjadi
// ============================================================
function SidebarNav({
  collapsed = false,
  onNavigate,
  planCode = "lite",
  role = "owner",
  features = [],
}: {
  collapsed?: boolean;
  onNavigate?: () => void;
  planCode?: PlanCode;
  role?: TenantRole;
  features?: string[];
}) {
  const pathname = usePathname();
  const [hoveredGroupId, setHoveredGroupId] = useState<string | null>(null);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => ({
    utama: true,
    kasir: true,
  }));

  const visibleGroups = useMemo(
    () => filterNavGroups(navGroups, { planCode, role, features }),
    [planCode, role, features],
  );

  function toggle(id: string, current: boolean) {
    setOpenGroups((prev) => ({ ...prev, [id]: !current }));
  }

  return (
    <nav
      className={cn(
        "flex-1 space-y-1 overflow-y-auto py-4",
        noScrollbar,
        collapsed ? "px-2" : "px-3",
      )}
      aria-label="Navigasi aplikasi"
    >
      {!collapsed && (
        <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
          Menu
        </p>
      )}
      {visibleGroups.map((group) => (
        <NavGroupItem
          key={group.id}
          group={group}
          pathname={pathname}
          collapsed={collapsed}
          open={openGroups[group.id] ?? isGroupActive(group, pathname)}
          hovered={hoveredGroupId === group.id}
          onHoverChange={(next) => setHoveredGroupId(next ? group.id : null)}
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

// ============================================================
// SidebarBrand
// ============================================================
function SidebarBrand({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <div
      className={cn(
        "flex items-center py-4",
        collapsed ? "justify-center px-2" : "gap-3 px-4",
      )}
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm shadow-brand-600/20">
        <Layers className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
      </span>
      {!collapsed && (
        <div className="min-w-0">
          <p className="text-sm font-bold tracking-tight text-slate-950">
            Omzetly
          </p>
          <p className="truncate text-xs text-slate-500">Kasir</p>
        </div>
      )}
    </div>
  );
}

// ============================================================
// SidebarFooter
// ============================================================
function SidebarFooter({ collapsed = false }: { collapsed?: boolean }) {
  if (collapsed) {
    return (
      <div className="flex justify-center border-t border-slate-100 p-2">
        <span
          title="Arahkan kursor ke ikon untuk melihat submenu"
          className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-500"
        >
          <HelpCircle
            className="h-4 w-4"
            strokeWidth={1.8}
            aria-hidden="true"
          />
        </span>
      </div>
    );
  }

  return (
    <div className="border-t border-slate-100 px-4 py-3.5">
      <div className="rounded-xl bg-slate-50 px-3 py-2.5">
        <p className="text-xs font-medium text-slate-700">Butuh bantuan?</p>
        <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
          Mulai dari Dashboard untuk ringkasan, Kasir untuk transaksi, lalu
          kelola master data, operasional, dan laporan dari menu lainnya.
        </p>
      </div>
    </div>
  );
}

// ============================================================
// Sidebar (desktop)
// ============================================================
export function Sidebar({
  planCode = "lite",
  role = "owner",
  features = [],
}: {
  planCode?: PlanCode;
  role?: TenantRole;
  features?: string[];
}) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      className={cn(
        "sticky top-0 z-30 hidden h-screen shrink-0 flex-col overflow-hidden border-r border-slate-200 bg-white transition-[width] duration-200 lg:flex",
        collapsed ? "w-[4.5rem]" : "w-72",
      )}
    >
      <div
        className={cn(
          "flex items-center",
          collapsed ? "flex-col gap-1 pb-2" : "justify-between pr-2",
        )}
      >
        <SidebarBrand collapsed={collapsed} />
        <button
          type="button"
          onClick={() => setCollapsed((prev) => !prev)}
          title={collapsed ? "Luaskan sidebar" : "Ciutkan sidebar"}
          aria-label={collapsed ? "Luaskan sidebar" : "Ciutkan sidebar"}
          aria-pressed={collapsed}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-500 transition hover:bg-slate-50 hover:text-slate-900"
        >
          <ChevronLeft
            className={cn(
              "h-4 w-4 transition-transform duration-200",
              collapsed && "rotate-180",
            )}
            strokeWidth={1.8}
            aria-hidden="true"
          />
        </button>
      </div>

      <div className="border-t border-slate-100" />
      <SidebarNav
        key={collapsed ? "collapsed" : "expanded"}
        collapsed={collapsed}
        planCode={planCode}
        role={role}
        features={features}
      />
      <SidebarFooter collapsed={collapsed} />
    </aside>
  );
}

// ============================================================
// MobileSidebar
// ============================================================
export function MobileSidebar({
  open,
  onClose,
  planCode = "lite",
  role = "owner",
  features = [],
}: {
  open: boolean;
  onClose: () => void;
  planCode?: PlanCode;
  role?: TenantRole;
  features?: string[];
}) {
  const pathname = usePathname();

  useEffect(() => {
    onClose();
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
          "fixed inset-y-0 left-0 z-50 flex w-[min(20rem,calc(100vw-3rem))] flex-col overflow-hidden border-r border-slate-200 bg-white shadow-xl transition-transform duration-200",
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
            <X className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
          </button>
        </div>
        <div className="border-t border-slate-100" />
        <SidebarNav
          onNavigate={onClose}
          planCode={planCode}
          role={role}
          features={features}
        />
        <SidebarFooter />
      </aside>
    </div>
  );
}
