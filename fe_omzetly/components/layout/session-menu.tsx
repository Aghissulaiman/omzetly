"use client";

import { useEffect, useState, useRef } from "react";
import { Badge, Button } from "@/components/ui";
import { initials, roleLabel } from "@/lib/format";

export function SessionMenu() {
  const [session, setSession] = useState<
    | {
        displayName: string;
        tenantName: string;
        role: string;
      }
    | null
  >(null);
  const sessionRef = useRef<
    | {
        displayName: string;
        tenantName: string;
        role: string;
      }
    | null
  >(null);

  useEffect(() => {
    // Read session from cookie client-side
    const cookie = document.cookie
      .split("; ")
      .find((row) => row.startsWith("omzetly_session="));
    if (cookie) {
      const raw = cookie.split("=")[1];
      const parsed = JSON.parse(raw) as {
        displayName: string;
        tenantName: string;
        role: string;
      };
      // Use setTimeout to avoid calling setState synchronously within an effect
      setTimeout(() => setSession(parsed), 0);
      sessionRef.current = parsed;
    }
  }, []);

  const handleLogout = async () => {
    const res = await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
    });
    const data = await res.json();
    if (data.success) {
      window.location.href = "/";
    }
  };

  if (!session) {
    return (
      <div className="flex items-center gap-3">
        <span className="hidden text-xs text-slate-500 sm:inline">
          Belum terhubung
        </span>
        <a href="/login" className="text-sm underline text-brand-600 hover:text-brand-800">
          Masuk
        </a>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <div className="hidden text-right sm:block">
        <p className="text-sm font-semibold text-slate-900">
          {session!.displayName}
        </p>
        <p className="text-xs text-slate-500">{session!.tenantName}</p>
      </div>
      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">
        {initials(session!.displayName)}
      </span>
      <Badge tone="success" className="hidden sm:inline-flex">
        {roleLabel(session!.role)}
      </Badge>
      <Button variant="ghost" size="sm" onClick={handleLogout}>
        Keluar
      </Button>
    </div>
  );
}