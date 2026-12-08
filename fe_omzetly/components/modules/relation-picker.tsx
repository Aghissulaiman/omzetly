"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CheckIcon } from "@/components/ui";
import { cn } from "@/lib/cn";

export type RelationOption = {
  value: string;
  label: string;
  hint?: string;
  meta?: Record<string, string | number>;
};

export function RelationPicker({
  id,
  options,
  value,
  onChange,
  placeholder = "Pilih data…",
  required = false,
  disabled = false,
  error = false,
}: {
  id?: string;
  options: RelationOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  error?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const selected = options.find((option) => option.value === value);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return options;
    return options.filter((option) =>
      `${option.label} ${option.hint ?? ""} ${option.value}`
        .toLowerCase()
        .includes(needle),
    );
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    searchRef.current?.focus();

    function handlePointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  function pick(next: string) {
    onChange(next);
    setOpen(false);
    setQuery("");
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className={cn(
          "flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border bg-white px-3 py-2 text-left text-sm transition",
          error
            ? "border-rose-300 ring-2 ring-rose-100"
            : "border-slate-200 hover:border-slate-300",
          disabled && "cursor-not-allowed bg-slate-50 opacity-60",
        )}
      >
        <span className="min-w-0">
          {selected ? (
            <>
              <span className="block truncate font-medium text-slate-900">
                {selected.label}
              </span>
              {selected.hint ? (
                <span className="block truncate text-xs text-slate-500">
                  {selected.hint}
                </span>
              ) : null}
            </>
          ) : (
            <span className="text-slate-400">
              {placeholder}
              {required ? <span className="ml-1 text-rose-500">*</span> : null}
            </span>
          )}
        </span>
        <span className="flex shrink-0 items-center gap-2">
          {selected ? (
            <span className="hidden max-w-24 truncate rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500 sm:block">
              {selected.value}
            </span>
          ) : null}
          <svg
            viewBox="0 0 24 24"
            className={cn(
              "h-4 w-4 text-slate-400 transition-transform",
              open && "rotate-180",
            )}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </span>
      </button>

      {open ? (
        <div className="mt-2 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
          <div className="border-b border-slate-100 p-2">
            <input
              ref={searchRef}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari nama, kode, atau ID…"
              className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
            />
          </div>
          <div role="listbox" className="max-h-64 overflow-y-auto p-1">
            {!required ? (
              <button
                type="button"
                onClick={() => pick("")}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-slate-500 hover:bg-slate-50"
              >
                <span className="flex h-4 w-4 items-center justify-center rounded border border-slate-300" />
                Kosongkan pilihan
              </button>
            ) : null}

            {filtered.length === 0 ? (
              <p className="px-3 py-6 text-center text-xs text-slate-500">
                Tidak ada pilihan yang cocok.
              </p>
            ) : (
              filtered.map((option) => {
                const active = option.value === value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => pick(option.value)}
                    className={cn(
                      "flex w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left transition",
                      active ? "bg-brand-50" : "hover:bg-slate-50",
                    )}
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                        active
                          ? "border-brand-600 bg-brand-600 text-white"
                          : "border-slate-300",
                      )}
                    >
                      {active ? <CheckIcon className="h-3 w-3" /> : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-slate-900">
                        {option.label}
                      </span>
                      {option.hint ? (
                        <span className="mt-0.5 block truncate text-xs text-slate-500">
                          {option.hint}
                        </span>
                      ) : null}
                      <span className="mt-0.5 block truncate font-mono text-[10px] text-slate-400">
                        {option.value}
                      </span>
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
