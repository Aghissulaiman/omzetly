"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import { usePathname, useRouter } from "next/navigation";
import { Badge } from "@/components/ui";
import { initials, roleLabel } from "@/lib/format";
import { supabase } from "@/lib/supabase/client";

type SessionUser = {
  displayName: string;
  tenantName: string;
  role: string;
  email?: string;
};

type SessionState =
  | { status: "loading" }
  | { status: "anonymous" }
  | { status: "authenticated"; user: SessionUser };

type NotificationItem = {
  id: string;
  title: string;
  message?: string;
  created_at: string;
  read_at: string | null;
};

function timeAgo(iso: string) {
  const d = new Date(iso).getTime();
  if (Number.isNaN(d)) return '';
  const diff = Math.floor((Date.now() - d) / 1000);
  if (diff < 60) return 'Baru saja';
  if (diff < 3600) return `${Math.floor(diff/60)} menit lalu`;
  if (diff < 86400) return `${Math.floor(diff/3600)} jam lalu`;
  if (diff < 172800) return 'Kemarin';
  return new Date(iso).toLocaleDateString('id-ID');
}

export function SessionMenu() {
  const pathname = usePathname();
  const router = useRouter();
  const [state, setState] = useState<SessionState>({ status: "loading" });
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const wrapperRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((item) => !item.read_at).length;

  async function loadNotifications() {
    try {
      const res = await fetch('/api/backend/notifications?limit=10', { credentials: 'include', cache: 'no-store' });
      const payload = await res.json().catch(() => null) as any;
      const rows = Array.isArray(payload?.data) ? payload.data : [];
      setNotifications(rows.map((n: any) => ({ id: String(n.id), title: String(n.title ?? ''), message: n.message ?? '', created_at: String(n.created_at ?? ''), read_at: n.read_at ?? null })));
    } catch {
      // ignore
    }
  }

  useEffect(() => { if (state.status === 'authenticated') void loadNotifications(); }, [state.status, pathname]);

  useEffect(() => {
    let active = true;

    async function loadSession() {
      try {
        const res = await fetch("/api/auth/session", {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        });
        const data = (await res.json().catch(() => null)) as {
          authenticated?: boolean;
          user?: SessionUser;
        } | null;

        if (!active) return;

        if (res.ok && data?.authenticated && data.user?.displayName) {
          setState({ status: "authenticated", user: data.user });
        } else {
          setState({ status: "anonymous" });
        }
      } catch {
        if (active) setState({ status: "anonymous" });
      }
    }

    void loadSession();
    return () => {
      active = false;
    };
  }, [pathname]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setIsProfileOpen(false);
      setIsNotifOpen(false);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [pathname]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(event.target as Node)
      ) {
        setIsProfileOpen(false);
        setIsNotifOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsProfileOpen(false);
        setIsNotifOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const handleToggleNotif = () => {
    const next = !isNotifOpen;
    setIsNotifOpen(next);
    setIsProfileOpen(false);
    if (next) void loadNotifications();
  };

  const handleToggleProfile = () => {
    setIsProfileOpen((prev) => !prev);
    setIsNotifOpen(false);
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((item) => ({ ...item, read_at: item.read_at ?? new Date().toISOString() })));
    try { await fetch('/api/backend/notifications/read-all', { method: 'POST', credentials: 'include' }); } catch { /* ignore */ }
  };

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);

    try {
      // Hapus sesi app (cookie + refresh token backend)
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });
    } catch {
      // Tetap lanjut bersihkan sesi lokal.
    } finally {
      // Hapus total sesi token login Supabase di browser.
      await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
      setIsProfileOpen(false);
      router.replace("/login");
      router.refresh();
      setIsLoggingOut(false);
    }
  };

  if (state.status !== "authenticated") {
    return (
      <div className="flex items-center gap-3">
        <span className="hidden text-xs text-slate-500 sm:inline">
          {state.status === "loading" ? "Memuat sesi..." : "Belum terhubung"}
        </span>
        {state.status !== "loading" ? (
          <Link
            href="/login"
            className="text-sm underline text-brand-600 hover:text-brand-800"
          >
            Masuk
          </Link>
        ) : null}
      </div>
    );
  }

  const { user } = state;

  return (
    <div ref={wrapperRef} className="my-1 flex items-center gap-2.5">
      {/* Tombol Lonceng Notifikasi */}
      <div className="relative">
        <button
          type="button"
          onClick={handleToggleNotif}
          aria-label="Notifikasi"
          aria-expanded={isNotifOpen}
          aria-haspopup="menu"
          className="relative flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/90 bg-white text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
        >
          <svg
            className="h-4 w-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
            <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
          </svg>

          {unreadCount > 0 && (
            <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />
          )}
        </button>

        {isNotifOpen && (
          <div
            role="menu"
            className="absolute right-0 z-50 mt-2.5 w-[min(20rem,calc(100vw-2rem))] origin-top-right rounded-3xl border border-slate-200/80 bg-white p-2.5 shadow-lg ring-1 ring-black/5 sm:w-80"
          >
            <div className="flex items-center justify-between px-3 py-1.5">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-slate-900">
                  Notifikasi
                </span>
                {unreadCount > 0 && (
                  <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-[11px] font-semibold text-brand-700">
                    {unreadCount} baru
                  </span>
                )}
              </div>

              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="text-xs font-medium text-brand-600 hover:text-brand-800"
                >
                  Tandai dibaca
                </button>
              )}
            </div>

            <div className="my-1.5 border-t border-slate-100" />

            <div className="max-h-64 space-y-1 overflow-y-auto">
              {notifications.length > 0 ? (
                notifications.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setNotifications((prev) => prev.map((n) => n.id === item.id ? { ...n, read_at: n.read_at ?? new Date().toISOString() } : n));
                      void fetch(`/api/backend/notifications/${encodeURIComponent(item.id)}/read`, { method: 'PATCH', credentials: 'include' }).catch(() => null);
                      setIsNotifOpen(false);
                      router.push(`/notifications/${item.id}` as any);
                    }}
                    className={`flex w-full items-start gap-2.5 rounded-2xl px-3 py-2 text-left transition hover:bg-slate-50 ${
                      !item.read_at ? "bg-brand-50/40" : ""
                    }`}
                  >
                    <span
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                        !item.read_at ? "bg-brand-500" : "bg-transparent"
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-xs leading-snug ${
                          !item.read_at
                            ? "font-semibold text-slate-900"
                            : "text-slate-600"
                        }`}
                      >
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {timeAgo(item.created_at)}
                      </p>
                    </div>
                  </button>
                ))
              ) : (
                <p className="py-6 text-center text-xs text-slate-400">
                  Belum ada notifikasi
                </p>
              )}
            </div>
            <div className="mt-1.5 border-t border-slate-100 pt-1.5">
              <Link href={"/notifications" as Route} onClick={() => setIsNotifOpen(false)} className="block rounded-xl px-3 py-2 text-center text-xs font-medium text-brand-600 hover:bg-slate-50 hover:text-brand-800">
                Lihat semua notifikasi
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Tombol Profil */}
      <div className="relative">
        <button
          type="button"
          onClick={handleToggleProfile}
          aria-expanded={isProfileOpen}
          aria-haspopup="menu"
          className="flex items-center gap-2.5 rounded-full border border-slate-200/90 bg-white py-1.5 pl-1.5 pr-3.5 text-left transition hover:border-slate-300 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">
            {initials(user.displayName)}
          </span>

          <span className="hidden max-w-[150px] truncate text-xs font-semibold leading-none text-slate-800 sm:inline">
            {user.displayName}
          </span>

          <svg
            className="h-3.5 w-3.5 shrink-0 text-slate-400"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>

        {isProfileOpen && (
          <div
            role="menu"
            className="absolute right-0 z-50 mt-2.5 w-[min(16rem,calc(100vw-2rem))] origin-top-right rounded-3xl border border-slate-200/80 bg-white p-2 shadow-lg ring-1 ring-black/5"
          >
            <div className="px-3.5 py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="truncate text-sm font-semibold text-slate-900">
                  {user.displayName}
                </p>
                <Badge tone="success" className="shrink-0">
                  {roleLabel(user.role)}
                </Badge>
              </div>
              <p className="mt-1 truncate text-xs text-slate-500">
                {user.tenantName}
              </p>
              {user.email ? (
                <p className="mt-0.5 truncate text-[11px] text-slate-400">
                  {user.email}
                </p>
              ) : null}
            </div>

            <div className="my-1.5 border-t border-slate-100" />

            <Link
              href={"/profile" as never}
              role="menuitem"
              onClick={() => setIsProfileOpen(false)}
              className="flex items-center gap-3 rounded-full px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <svg
                className="h-4 w-4 text-slate-500"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
              Profil
            </Link>

            <Link
              href={"/settings" as never}
              role="menuitem"
              onClick={() => setIsProfileOpen(false)}
              className="flex items-center gap-3 rounded-full px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <svg
                className="h-4 w-4 text-slate-500"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              Pengaturan
            </Link>

            <Link
              href={"/help" as never}
              role="menuitem"
              onClick={() => setIsProfileOpen(false)}
              className="flex items-center gap-3 rounded-full px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <svg
                className="h-4 w-4 text-slate-500"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="10" />
                <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                <path d="M12 17h.01" />
              </svg>
              Pusat bantuan
            </Link>

            <div className="my-1.5 border-t border-slate-100" />

            <button
              type="button"
              role="menuitem"
              disabled={isLoggingOut}
              onClick={handleLogout}
              className="flex w-full items-center gap-3 rounded-full px-3.5 py-2 text-left text-sm font-medium text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
            >
              <svg
                className="h-4 w-4 text-rose-500"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" x2="9" y1="12" y2="12" />
              </svg>
              {isLoggingOut ? "Keluar..." : "Keluar"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
