"use client";

import { useSyncExternalStore } from "react";
import { Check, Monitor, Moon, Sun } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui";
import { cn } from "@/lib/cn";
import {
  persistThemePreference,
  readThemePreference,
  THEME_CHANGE_EVENT,
  type ThemePreference,
} from "@/lib/theme";

const THEME_OPTIONS = [
  {
    value: "system",
    label: "Sesuai perangkat",
    description: "Otomatis mengikuti mode terang atau gelap perangkat.",
    icon: Monitor,
  },
  {
    value: "light",
    label: "Terang",
    description: "Selalu tampilkan antarmuka terang.",
    icon: Sun,
  },
  {
    value: "dark",
    label: "Gelap",
    description: "Selalu tampilkan antarmuka gelap.",
    icon: Moon,
  },
] as const;

function subscribe(onStoreChange: () => void) {
  if (typeof window === "undefined") return () => {};
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(THEME_CHANGE_EVENT, onStoreChange);
  media.addEventListener("change", onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(THEME_CHANGE_EVENT, onStoreChange);
    media.removeEventListener("change", onStoreChange);
  };
}

function getSnapshot(): ThemePreference {
  return readThemePreference();
}

function getServerSnapshot(): ThemePreference {
  return "system";
}

export function ThemeSettings() {
  const preference = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  return (
    <Card id="tema" className="scroll-mt-24">
      <CardHeader>
        <CardTitle>Tema tampilan</CardTitle>
        <CardDescription>
          Pilih tema untuk perangkat ini. Pengaturan tersimpan otomatis dan
          berlaku di seluruh halaman.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div
          role="radiogroup"
          aria-label="Tema tampilan"
          className="grid gap-3 sm:grid-cols-3"
        >
          {THEME_OPTIONS.map((option) => {
            const Icon = option.icon;
            const active = preference === option.value;

            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => persistThemePreference(option.value)}
                className={cn(
                  "relative flex h-full flex-col items-start gap-2 rounded-2xl border p-4 text-left transition",
                  active
                    ? "border-brand-500 bg-brand-50 ring-2 ring-brand-500/20"
                    : "border-slate-200 bg-white hover:border-brand-200 hover:bg-slate-50",
                )}
              >
                <span
                  className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-xl",
                    active
                      ? "bg-brand-600 text-white"
                      : "bg-slate-100 text-slate-500",
                  )}
                >
                  <Icon
                    className="h-4 w-4"
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />
                </span>
                <span className="text-sm font-semibold text-slate-900">
                  {option.label}
                </span>
                <span className="text-xs leading-5 text-slate-500">
                  {option.description}
                </span>
                {active ? (
                  <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-brand-600 text-white">
                    <Check
                      className="h-3 w-3"
                      strokeWidth={2.5}
                      aria-hidden="true"
                    />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Berlaku hanya di perangkat ini. Pilih “Sesuai perangkat” agar Omzetly
          mengikuti pengaturan sistem.
        </p>
      </CardContent>
    </Card>
  );
}
