"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowUpRight, Bot, Copy, GripVertical, RotateCcw, Send, Sparkles, Trash2, X } from "lucide-react";

type Role = "user" | "assistant";
type NavTarget = { path: string; label: string };
type ChatMessage = {
  id: string;
  role: Role;
  content: string;
  navigation?: NavTarget[];
};

const STORAGE_KEY = "omzetly-ai-chat-v2";
const POS_KEY = "omzetly-ai-fab-pos-v1";

type PageContextPayload = {
  page: string;
  search?: string;
  filter?: string;
  selected?: string;
  note?: string;
};

const SUGGESTIONS = [
  "Stok barang apa yang hampir habis?",
  "Berapa total penjualan hari ini?",
  "Produk mana yang paling laris?",
  "Cara cepat input transaksi?",
];

const CONTEXT_SUGGESTIONS: Record<string, string[]> = {
  "/home": [
    "Produk apa yang stoknya menipis?",
    "Buka halaman stok",
    "Berapa omzet hari ini?",
    "Cara cepat cari produk di kasir?",
  ],
  "/dashboard": [
    "Ringkasan penjualan hari ini berapa?",
    "Stok apa yang perlu segera diisi?",
    "Buka laporan penjualan",
    "Produk terlaris bulan ini apa?",
  ],
  "/sales": [
    "Total omzet bulan ini berapa?",
    "Transaksi terbesar hari ini apa?",
    "Buka arus kas",
    "Ada transaksi void/refund?",
  ],
  "/reports": [
    "Ringkas penjualan minggu ini",
    "Stok menipis ada berapa?",
    "Buka dashboard",
    "Rata-rata nilai transaksi berapa?",
  ],
  "/stock": [
    "Barang apa yang habis?",
    "Tampilkan stok menipis saja",
    "Cari stok Kopi Susu",
    "Buka mutasi stok",
  ],
  "/orders": [
    "Pesanan apa yang masih perlu diproses?",
    "Buka kasir",
    "Berapa omzet hari ini?",
    "Buka riwayat penjualan",
  ],
};

function suggestionsFor(pathname: string | null): string[] {
  const path = (pathname || "/").split("?")[0];
  const exact = CONTEXT_SUGGESTIONS[path];
  if (exact) return exact;
  const prefix = "/" + path.split("/").filter(Boolean)[0];
  return CONTEXT_SUGGESTIONS[prefix] ?? SUGGESTIONS;
}

function normalizeNavigation(input: unknown): NavTarget[] | undefined {
  if (!Array.isArray(input)) return undefined;
  const seen = new Set<string>();
  const out: NavTarget[] = [];
  for (const item of input) {
    if (!item || typeof item !== "object") continue;
    const path = (item as NavTarget).path;
    const label = (item as NavTarget).label;
    if (
      typeof path === "string" &&
      path.startsWith("/") &&
      !path.startsWith("//") &&
      path.length <= 120 &&
      typeof label === "string" &&
      label.length <= 60 &&
      !seen.has(path)
    ) {
      seen.add(path);
      out.push({ path, label });
    }
    if (out.length >= 3) break;
  }
  return out.length ? out : undefined;
}

const LOADING_STEPS = [
  "Menghubungkan ke data tokomu...",
  "Mengecek data terbaru...",
  "Menyusun jawaban...",
];

function uid() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function loadMessages(): ChatMessage[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (m): m is ChatMessage =>
          !!m &&
          typeof m === "object" &&
          typeof (m as ChatMessage).id === "string" &&
          ((m as ChatMessage).role === "user" || (m as ChatMessage).role === "assistant") &&
          typeof (m as ChatMessage).content === "string",
      )
      .map((m) => ({ ...m, navigation: normalizeNavigation((m as ChatMessage).navigation) }))
      .slice(-50);
  } catch {
    return [];
  }
}

function saveMessages(messages: ChatMessage[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-50)));
  } catch {
    // ignore
  }
}

type Pos = { x: number; y: number };

function clampPos(pos: Pos, size: number): Pos {
  if (typeof window === "undefined") return pos;
  const pad = 8;
  const maxX = window.innerWidth - size - pad;
  const maxY = window.innerHeight - size - pad;
  return {
    x: Math.min(Math.max(pad, pos.x), Math.max(pad, maxX)),
    y: Math.min(Math.max(pad, pos.y), Math.max(pad, maxY)),
  };
}

function defaultPos(size: number): Pos {
  if (typeof window === "undefined") return { x: 16, y: 16 };
  return { x: window.innerWidth - size - 20, y: window.innerHeight - size - 96 };
}

function loadPos(size: number): Pos {
  if (typeof window === "undefined") return defaultPos(size);
  try {
    const raw = localStorage.getItem(POS_KEY);
    if (!raw) return defaultPos(size);
    const parsed = JSON.parse(raw) as { x?: unknown; y?: unknown };
    if (typeof parsed.x === "number" && typeof parsed.y === "number") {
      return clampPos({ x: parsed.x, y: parsed.y }, size);
    }
  } catch {
    // ignore
  }
  return defaultPos(size);
}

function savePos(pos: Pos) {
  try {
    localStorage.setItem(POS_KEY, JSON.stringify(pos));
  } catch {
    // ignore
  }
}

function renderInline(text: string, onNavigate: (path: string) => void) {
  // Small safe inline renderer: **bold**, `code`, and [label](/path) links.
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={i} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code key={i} className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[12px] text-slate-800">
          {part.slice(1, -1)}
        </code>
      );
    }
    const link = /^\[([^\]]+)\]\((\/[^)]+)\)$/.exec(part);
    if (link) {
      const label = link[1];
      const path = link[2];
      if (path.startsWith("/") && !path.startsWith("//")) {
        return (
          <button
            key={i}
            type="button"
            onClick={() => onNavigate(path)}
            className="inline font-semibold text-brand-700 underline decoration-brand-300 underline-offset-2 hover:text-brand-900"
          >
            {label}
          </button>
        );
      }
    }
    return <span key={i}>{part}</span>;
  });
}

function splitMarkdownRow(line: string): string[] | null {
  const value = line.trim();
  if (!value.startsWith("|") || !value.endsWith("|")) return null;
  return value
    .slice(1, -1)
    .split("|")
    .map((cell) => cell.trim());
}

function isMarkdownDivider(cells: string[]): boolean {
  return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell.replace(/\s/g, "")));
}

function MarkdownTable({ rows, onNavigate }: { rows: string[][]; onNavigate: (path: string) => void }) {
  const header = rows[0] ?? [];
  const body = rows.slice(1);
  return (
    <div className="my-2 w-full overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table className="w-full border-collapse text-left text-[12px]">
        <thead>
          <tr className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
            {header.map((cell, i) => (
              <th key={i} className="whitespace-nowrap border-b border-slate-200 px-2.5 py-2 font-semibold">
                {renderInline(cell, onNavigate)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {body.map((row, ri) => (
            <tr key={ri} className={ri % 2 === 1 ? "bg-slate-50/60" : undefined}>
              {header.map((_, ci) => (
                <td key={ci} className="whitespace-nowrap border-b border-slate-100 px-2.5 py-2 align-top text-slate-700">
                  {renderInline(row[ci] ?? "", onNavigate)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function renderMessageContent(content: string, onNavigate: (path: string) => void) {
  const lines = content.split(/\n/);
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const headerCells = splitMarkdownRow(lines[i]);
    const dividerCells = i + 1 < lines.length ? splitMarkdownRow(lines[i + 1]) : null;
    if (headerCells && dividerCells && isMarkdownDivider(dividerCells) && headerCells.length === dividerCells.length) {
      const rows: string[][] = [headerCells];
      i += 2;
      while (i < lines.length) {
        const cells = splitMarkdownRow(lines[i]);
        if (!cells) break;
        rows.push(cells);
        i += 1;
      }
      blocks.push(<MarkdownTable key={`table-${i}`} rows={rows} onNavigate={onNavigate} />);
      continue;
    }

    const line = lines[i];
    const bullet = /^(\s*)([-*•]|\d+\.)\s+(.*)$/.exec(line);
    if (bullet) {
      const marker = /^\d+\.$/.test(bullet[2]) ? bullet[2] : "•";
      blocks.push(
        <div key={`line-${i}`} className="flex gap-1.5">
          <span className="shrink-0 select-none text-slate-400">{marker}</span>
          <span>{renderInline(bullet[3], onNavigate)}</span>
        </div>,
      );
    } else {
      blocks.push(<div key={`line-${i}`}>{renderInline(line, onNavigate)}</div>);
    }
    i += 1;
  }

  return blocks;
}

type MessageBubbleProps = {
  message: ChatMessage;
  onNavigate: (path: string) => void;
  onCopy: () => void;
  onRetry?: () => void;
};

function MessageBubble({ message, onNavigate, onCopy, onRetry }: MessageBubbleProps) {
  const isUser = message.role === "user";
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    onCopy();
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div className={`flex max-w-[90%] min-w-0 flex-col ${isUser ? "items-end" : "items-start"}`}>
        <div
          className={`max-w-full rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed shadow-sm ${
            isUser
              ? "bg-brand-600 text-white rounded-br-md"
              : "bg-white text-slate-700 border border-slate-200 rounded-bl-md"
          }`}
        >
          <div className="whitespace-pre-wrap break-words">
            {isUser
              ? message.content.split(/\n/).map((line, idx) => (
                  <div key={idx}>{renderInline(line, onNavigate)}</div>
                ))
              : renderMessageContent(message.content, onNavigate)}
          </div>

          {!!message.navigation?.length && (
            <div className="mt-2 flex flex-wrap gap-1.5 border-t border-slate-100 pt-2">
              {message.navigation.map((nav) => (
                <button
                  key={nav.path}
                  type="button"
                  onClick={() => onNavigate(nav.path)}
                  className="inline-flex items-center gap-1 rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1.5 text-[11px] font-semibold text-brand-700 transition hover:bg-brand-100"
                >
                  Buka {nav.label}
                  <ArrowUpRight className="h-3 w-3" />
                </button>
              ))}
            </div>
          )}
        </div>

        {!isUser && (
          <div className="mt-1 flex items-center gap-1 px-1 text-[10px] text-slate-400">
            <button type="button" onClick={handleCopy} className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-slate-100 hover:text-slate-600">
              <Copy className="h-3 w-3" />
              {copied ? "Tersalin" : "Salin"}
            </button>
            {onRetry && (
              <button type="button" onClick={onRetry} className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-slate-100 hover:text-slate-600">
                <RotateCcw className="h-3 w-3" />
                Ulangi
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function AiAssistant() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadMessages());
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fabSize = 56;
  const [pos, setPos] = useState<Pos>({ x: 0, y: 0 });
  const [mounted, setMounted] = useState(false);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);
  const listRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    setPos(loadPos(fabSize));
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const onResize = () => setPos((p) => clampPos(p, fabSize));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [mounted]);

  useEffect(() => {
    saveMessages(messages);
  }, [messages]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => inputRef.current?.focus(), 120);
    return () => clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, open, loading]);

  const onPointerDown = (e: React.PointerEvent) => {
    if (open) return; // don't drag when panel open
    if (e.button !== 0) return;
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: pos.x,
      originY: pos.y,
      moved: false,
    };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) drag.moved = true;
    if (!drag.moved) return;
    const next = clampPos({ x: drag.originX + dx, y: drag.originY + dy }, fabSize);
    setPos(next);
  };

  const endDrag = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    if (drag.moved) {
      savePos(clampPos({ x: pos.x, y: pos.y }, fabSize));
      suppressClickRef.current = true;
      setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);
    }
    dragRef.current = null;
  };

  const send = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || loading) return;
      setError(null);
      const userMsg: ChatMessage = { id: uid(), role: "user", content: trimmed };
      const nextMessages = [...messages, userMsg].slice(-40);
      setMessages(nextMessages);
      setInput("");
      setLoading(true);
      try {
        let pageCtx: PageContextPayload = { page: pathname || "/" };
        try {
          const raw = sessionStorage.getItem("omzetly-ai-page-context");
          if (raw) {
            const parsed = JSON.parse(raw) as Partial<PageContextPayload>;
            if (parsed && typeof parsed === "object") {
              pageCtx = {
                page: typeof parsed.page === "string" && parsed.page ? parsed.page : (pathname || "/"),
                search: typeof parsed.search === "string" ? parsed.search.slice(0, 120) : undefined,
                filter: typeof parsed.filter === "string" ? parsed.filter.slice(0, 120) : undefined,
                selected: typeof parsed.selected === "string" ? parsed.selected.slice(0, 120) : undefined,
                note: typeof parsed.note === "string" ? parsed.note.slice(0, 240) : undefined,
              };
            }
          }
        } catch {}
        const res = await fetch("/api/ai/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
            context: pageCtx,
          }),
        });
        const payload = (await res.json().catch(() => null)) as
          | { data?: { reply?: string; meta?: { mutated?: boolean } }; error?: { message?: string } }
          | null;
        if (!res.ok) {
          throw new Error(payload?.error?.message || "Gagal menghubungi asisten AI.");
        }
        const reply = payload?.data?.reply?.trim();
        if (!reply) throw new Error("AI tidak memberikan jawaban.");
        const assistantMsg: ChatMessage = { id: uid(), role: "assistant", content: reply };
        setMessages((prev) => [...prev, assistantMsg].slice(-40));
        if (payload?.data?.meta?.mutated) {
          // refresh current page data so UI reflects the change
          setTimeout(() => {
            try { window.dispatchEvent(new CustomEvent("omzetly:data-mutated")); } catch {}
            try { router.refresh(); } catch {}
          }, 300);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
      } finally {
        setLoading(false);
      }
    },
    [loading, messages, pathname],
  );

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void send(input);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void send(input);
    }
  };

  const clearChat = () => {
    setMessages([]);
    setError(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const fabStyle: React.CSSProperties = mounted
    ? { left: pos.x, top: pos.y }
    : { right: 20, bottom: 96 };

  return (
    <>
      {/* Floating button */}
      {!open && (
        <button
          type="button"
          aria-label="Buka asisten AI"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onClick={() => {
            if (suppressClickRef.current) return;
            setOpen(true);
          }}
          style={fabStyle}
          className="fixed z-[70] flex h-14 w-14 items-center justify-center rounded-full bg-brand-600 text-white shadow-lg shadow-brand-600/30 ring-4 ring-white transition hover:bg-brand-700 hover:scale-105 active:scale-95 touch-none"
        >
          <Sparkles className="h-6 w-6" />
          <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-4 w-4 rounded-full bg-emerald-500 ring-2 ring-white" />
          </span>
        </button>
      )}

      {/* Overlay (mobile) */}
      {open && (
        <div
          className="fixed inset-0 z-[70] bg-slate-900/20 backdrop-blur-[1px] sm:bg-transparent sm:backdrop-blur-0"
          aria-hidden="true"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Panel */}
      <aside
        aria-label="Asisten AI Omzetly"
        aria-hidden={!open}
        className={`fixed top-0 right-0 z-[80] flex h-dvh w-full max-w-[100vw] flex-col border-l border-slate-200 bg-slate-50 shadow-2xl transition-transform duration-300 ease-out sm:w-[420px] ${
          open ? "translate-x-0" : "translate-x-full pointer-events-none"
        }`}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
              <Bot className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold text-slate-900 truncate">Ozy</p>
                <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                  AI Asisten
                </span>
              </div>
              <p className="text-[11px] text-slate-500 truncate">Sadar konteks & bisa cek data tokomu</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={clearChat}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              title="Bersihkan chat"
              aria-label="Bersihkan chat"
            >
              <Trash2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Tutup asisten AI"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Hint */}
        <div className="px-4 py-2 bg-brand-50/60 border-b border-brand-100 flex items-center gap-2 text-[11px] text-brand-700">
          <GripVertical className="h-3.5 w-3.5 shrink-0" />
          <span>Tip: tombol Ozy bisa kamu <span className="font-semibold">geser-geser</span> di layar.</span>
        </div>

        {/* Messages */}
        <div ref={listRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
          {messages.length === 0 ? (
            <div className="pt-6">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-100 text-brand-700">
                <Sparkles className="h-7 w-7" />
              </div>
              <h3 className="text-center text-sm font-semibold text-slate-900">Halo, aku Ozy 👋</h3>
              <p className="mt-1 text-center text-xs text-slate-500 px-4">
                Tanyakan apa saja soal toko kamu. Aku bisa bantu cek stok, penjualan, atau ubah data (dengan konfirmasi).
              </p>
              <div className="mt-5 space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 px-1">Coba tanyakan</p>
                {(CONTEXT_SUGGESTIONS[pathname || "/"] || SUGGESTIONS).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => void send(s)}
                    className="w-full text-left rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-700 hover:border-brand-300 hover:bg-brand-50/40 hover:text-brand-800 transition-colors"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m) => (
              <MessageBubble
                key={m.id}
                message={m}
                onNavigate={(path) => {
                  try {
                    router.push(path as never);
                    setOpen(false);
                  } catch {}
                }}
                onCopy={() => {
                  try {
                    void navigator.clipboard?.writeText(m.content);
                  } catch {}
                }}
                onRetry={
                  m.role === "assistant"
                    ? () => {
                        const idx = messages.findIndex((x) => x.id === m.id);
                        const prevUser = idx > 0 ? messages[idx - 1] : null;
                        if (prevUser && prevUser.role === "user") void send(prevUser.content);
                      }
                    : undefined
                }
              />
            ))
          )}

          {loading && (
            <div className="flex justify-start">
              <div className="rounded-2xl rounded-bl-md border border-slate-200 bg-white px-4 py-3 shadow-sm">
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-slate-300 animate-bounce [animation-delay:-0.2s]" />
                    <span className="h-2 w-2 rounded-full bg-slate-300 animate-bounce [animation-delay:-0.1s]" />
                    <span className="h-2 w-2 rounded-full bg-slate-300 animate-bounce" />
                  </div>
                  <span className="text-[11px] text-slate-400">Ozy sedang mengecek data...</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Error */}
        {error && (
          <div className="mx-4 mb-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-700">
            {error}
          </div>
        )}

        {/* Input */}
        <form onSubmit={onSubmit} className="border-t border-slate-200 bg-white p-3">
          <div className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 focus-within:border-brand-400 focus-within:ring-2 focus-within:ring-brand-100">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Tanya sesuatu..."
              rows={1}
              className="max-h-32 min-h-[24px] flex-1 resize-none bg-transparent text-[13px] text-slate-800 placeholder:text-slate-400 outline-none py-1"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white transition hover:bg-brand-700 disabled:opacity-40 disabled:hover:bg-brand-600"
              aria-label="Kirim pesan"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-2 text-center text-[10px] text-slate-400">
            Ozy bisa salah. Cek kembali info penting.
          </p>
        </form>
      </aside>
    </>
  );
}
