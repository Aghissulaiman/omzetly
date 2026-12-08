"use client";

import { useEffect } from "react";
import { cn } from "@/lib/cn";

export type ModuleToastState = {
  message: string;
  tone?: "success" | "info" | "warning";
} | null;

const tones = {
  success: "border-emerald-200 bg-emerald-50 text-emerald-800",
  info: "border-brand-200 bg-brand-50 text-brand-800",
  warning: "border-amber-200 bg-amber-50 text-amber-800",
};

export function ModuleToast({
  toast,
  onClose,
}: {
  toast: ModuleToastState;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(onClose, 4200);
    return () => window.clearTimeout(timer);
  }, [toast, onClose]);

  if (!toast) return null;

  return (
    <div className="pointer-events-none fixed inset-x-4 bottom-4 z-[80] flex justify-center sm:inset-x-auto sm:right-6 sm:justify-end">
      <div
        role="status"
        aria-live="polite"
        className={cn(
          "pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg",
          tones[toast.tone ?? "success"],
        )}
      >
        <span className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-current" />
        <p className="flex-1 leading-relaxed">{toast.message}</p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup notifikasi"
          className="rounded-md px-1 text-current/70 hover:bg-white/60 hover:text-current"
        >
          ×
        </button>
      </div>
    </div>
  );
}
