"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Badge, Button } from "@/components/ui";
import { initials, roleLabel } from "@/lib/format";

type SessionUser = {
  displayName: string;
  tenantName: string;
  role: string;
};

type SessionState =
  | { status: "loading" }
  | { status: "anonymous" }
  | { status: "authenticated"; user: SessionUser };

export function SessionMenu() {
  const pathname = usePathname();
  const [state, setState] = useState<SessionState>({ status: "loading" });

  useEffect(() => {
    let active = true;

    async function loadSession() {
      try {
        const res = await fetch("/api/auth/session", {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        });
        const data = (await res.json().catch(() => null)) as
          | { authenticated?: boolean; user?: SessionUser }
          | null;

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

  const handleLogout = async () => {
    const res = await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
    });
    const data = (await res.json().catch(() => null)) as { success?: boolean } | null;
    if (data?.success) {
      window.location.href = "/";
    }
  };

  if (state.status !== "authenticated") {
    return (
      <div className="flex items-center gap-3">
        <span className="hidden text-xs text-slate-500 sm:inline">
          {state.status === "loading" ? "Memuat sesi..." : "Belum terhubung"}
        </span>
        {state.status !== "loading" ? (
          <a href="/login" className="text-sm underline text-brand-600 hover:text-brand-800">
            Masuk
          </a>
        ) : null}
      </div>
    );
  }

  const { user } = state;

  return (
    <div className="flex items-center gap-3">
      <div className="hidden text-right sm:block">
        <p className="text-sm font-semibold text-slate-900">{user.displayName}</p>
        <p className="text-xs text-slate-500">{user.tenantName}</p>
      </div>
      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">
        {initials(user.displayName)}
      </span>
      <Badge tone="success" className="hidden sm:inline-flex">
        {roleLabel(user.role)}
      </Badge>
      <Button variant="ghost" size="sm" onClick={handleLogout}>
        Keluar
      </Button>
    </div>
  );
}