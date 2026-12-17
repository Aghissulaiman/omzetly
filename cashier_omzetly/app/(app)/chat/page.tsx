"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MessageCircle, Plus, RefreshCw, Send } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Label,
  Select,
  Skeleton,
} from "@/components/ui";
import { apiGet, apiSend } from "@/lib/api/browser";
import { errorMessage } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";
import { useInitialLoad } from "@/lib/use-initial-load";

type ChatStatus = "open" | "pending" | "resolved";

type Thread = {
  id: string;
  branch_id?: string | null;
  customer_name: string;
  customer_phone?: string | null;
  channel: "whatsapp" | "web" | "instagram" | "other";
  status: ChatStatus;
  last_message?: string | null;
  last_message_at?: string | null;
  unread_count: number;
  created_at: string;
};

type Message = {
  id: string;
  thread_id: string;
  sender: "customer" | "store" | "system";
  body: string;
  created_at: string;
};

type ThreadDetail = Thread & { messages: Message[] };

type Branch = { id: string; name: string };

const statusMeta: Record<ChatStatus, { label: string; tone: "success" | "warning" | "neutral" }> = {
  open: { label: "Terbuka", tone: "success" },
  pending: { label: "Menunggu", tone: "warning" },
  resolved: { label: "Selesai", tone: "neutral" },
};

const channelLabels: Record<string, string> = {
  whatsapp: "WhatsApp",
  web: "Web",
  instagram: "Instagram",
  other: "Lainnya",
};

export default function ChatPage() {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ThreadDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [creating, setCreating] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [newThread, setNewThread] = useState({
    customerName: "",
    customerPhone: "",
    channel: "whatsapp",
    branchId: "",
  });
  const endRef = useRef<HTMLDivElement | null>(null);

  const branchMap = useMemo(
    () => new Map(branches.map((branch) => [branch.id, branch.name])),
    [branches],
  );

  const loadThreads = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [threadResult, branchResult] = await Promise.allSettled([
      apiGet<Thread[]>("/chat/threads?limit=100&sort=last_message_at&order=desc"),
      apiGet<Branch[]>("/branches?limit=100&sort=name&order=asc"),
    ]);
    if (threadResult.status === "fulfilled") {
      const list = Array.isArray(threadResult.value.data) ? threadResult.value.data : [];
      setThreads(list);
      setSelectedId((current) => current ?? list[0]?.id ?? null);
    } else {
      setError(errorMessage(threadResult.reason, "Gagal memuat chat."));
    }
    if (branchResult.status === "fulfilled") {
      const list = Array.isArray(branchResult.value.data) ? branchResult.value.data : [];
      setBranches(list);
      setNewThread((current) => ({ ...current, branchId: current.branchId || list[0]?.id || "" }));
    }
    setLoading(false);
  }, []);

  useInitialLoad(loadThreads);

  const loadDetail = useCallback(async (id: string) => {
    setDetailLoading(true);
    setError(null);
    try {
      const response = await apiGet<ThreadDetail>(`/chat/threads/${id}`);
      setDetail(response.data);
    } catch (cause) {
      setError(errorMessage(cause, "Gagal memuat percakapan."));
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function run() {
      await Promise.resolve();
      if (!active) return;
      if (!selectedId) {
        setDetail(null);
        return;
      }
      await loadDetail(selectedId);
    }

    void run();
    return () => {
      active = false;
    };
  }, [selectedId, loadDetail]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [detail?.messages.length]);

  const selectedSummary = useMemo(
    () => threads.find((thread) => thread.id === selectedId) ?? null,
    [threads, selectedId],
  );

  async function sendMessage() {
    if (!selectedId || !draft.trim()) return;
    setSending(true);
    setError(null);
    try {
      const response = await apiSend<Message>(
        `/chat/threads/${selectedId}/messages`,
        "POST",
        { body: draft.trim(), sender: "store" },
      );
      setDetail((current) =>
        current
          ? { ...current, messages: [...current.messages, response.data], last_message: response.data.body }
          : current,
      );
      setThreads((current) =>
        current.map((thread) =>
          thread.id === selectedId
            ? { ...thread, last_message: response.data.body, last_message_at: response.data.created_at }
            : thread,
        ),
      );
      setDraft("");
    } catch (cause) {
      setError(errorMessage(cause, "Gagal mengirim pesan."));
    } finally {
      setSending(false);
    }
  }

  async function updateThreadStatus(status: ChatStatus) {
    if (!selectedId) return;
    setError(null);
    try {
      const response = await apiSend<Thread>(`/chat/threads/${selectedId}`, "PATCH", { status });
      setThreads((current) =>
        current.map((thread) => (thread.id === selectedId ? response.data : thread)),
      );
      setDetail((current) => (current ? { ...current, status: response.data.status } : current));
    } catch (cause) {
      setError(errorMessage(cause, "Gagal mengubah status chat."));
    }
  }

  async function createThread() {
    setCreating(true);
    setError(null);
    try {
      const response = await apiSend<ThreadDetail>("/chat/threads", "POST", {
        customerName: newThread.customerName,
        customerPhone: newThread.customerPhone || null,
        channel: newThread.channel,
        branchId: newThread.branchId || null,
        status: "open",
      });
      setThreads((current) => [response.data, ...current]);
      setSelectedId(response.data.id);
      setDetail(response.data);
      setNewThread((current) => ({ ...current, customerName: "", customerPhone: "" }));
      setShowCreate(false);
    } catch (cause) {
      setError(errorMessage(cause, "Gagal membuat percakapan."));
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
            Komunikasi
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Chat</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Inbox pelanggan dari WhatsApp, web, atau Instagram. Percakapan dan
            pesan disimpan di tabel chat_threads dan chat_messages.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => void loadThreads()} disabled={loading}>
            <RefreshCw className="h-4 w-4" /> Muat ulang
          </Button>
          <Button size="sm" onClick={() => setShowCreate((current) => !current)}>
            <Plus className="h-4 w-4" /> Chat baru
          </Button>
        </div>
      </div>

      {error ? (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {showCreate ? (
        <Card>
          <CardHeader><CardTitle>Mulai percakapan</CardTitle></CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div>
              <Label htmlFor="chat-name">Nama pelanggan</Label>
              <Input
                id="chat-name"
                value={newThread.customerName}
                onChange={(event) => setNewThread((current) => ({ ...current, customerName: event.target.value }))}
                placeholder="Nama pelanggan"
              />
            </div>
            <div>
              <Label htmlFor="chat-phone">Telepon</Label>
              <Input
                id="chat-phone"
                value={newThread.customerPhone}
                onChange={(event) => setNewThread((current) => ({ ...current, customerPhone: event.target.value }))}
                placeholder="0812..."
              />
            </div>
            <div>
              <Label htmlFor="chat-channel">Channel</Label>
              <Select
                id="chat-channel"
                value={newThread.channel}
                onChange={(event) => setNewThread((current) => ({ ...current, channel: event.target.value }))}
              >
                {Object.entries(channelLabels).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="chat-branch">Cabang</Label>
              <Select
                id="chat-branch"
                value={newThread.branchId}
                onChange={(event) => setNewThread((current) => ({ ...current, branchId: event.target.value }))}
              >
                <option value="">Semua cabang</option>
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>{branch.name}</option>
                ))}
              </Select>
            </div>
            <div className="sm:col-span-2 xl:col-span-4">
              <Button
                onClick={() => void createThread()}
                disabled={creating || !newThread.customerName.trim()}
              >
                {creating ? "Membuat..." : "Mulai chat"}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[0.75fr_1.25fr]">
        <Card className="max-h-[70vh] overflow-hidden">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle>Inbox</CardTitle>
              <Badge tone="neutral">{threads.length}</Badge>
            </div>
          </CardHeader>
          <CardContent className="max-h-[calc(70vh-4rem)] overflow-y-auto p-0">
            {loading ? (
              <div className="space-y-2 p-4">
                {[0, 1, 2].map((key) => <Skeleton key={key} className="h-16 w-full" />)}
              </div>
            ) : threads.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  icon={<MessageCircle className="h-6 w-6" />}
                  title="Belum ada chat"
                  description="Mulai percakapan baru untuk melihat inbox di sini."
                />
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {threads.map((thread) => {
                  const active = thread.id === selectedId;
                  const meta = statusMeta[thread.status];
                  return (
                    <button
                      key={thread.id}
                      type="button"
                      onClick={() => setSelectedId(thread.id)}
                      className={`flex w-full flex-col gap-1 px-4 py-3 text-left transition ${
                        active ? "bg-brand-50" : "hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-slate-900">{thread.customer_name}</p>
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                      </div>
                      <p className="truncate text-xs text-slate-500">
                        {thread.last_message ?? "Belum ada pesan"}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {channelLabels[thread.channel] ?? thread.channel}
                        {thread.branch_id ? ` · ${branchMap.get(thread.branch_id) ?? "Cabang"}` : ""}
                        {thread.last_message_at ? ` · ${formatDateTime(thread.last_message_at)}` : ""}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="flex max-h-[70vh] flex-col overflow-hidden">
          <CardHeader className="border-b border-slate-100">
            {selectedSummary ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle>{selectedSummary.customer_name}</CardTitle>
                  <p className="text-xs text-slate-500">
                    {selectedSummary.customer_phone ?? "Tanpa nomor"} ·{" "}
                    {channelLabels[selectedSummary.channel] ?? selectedSummary.channel}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {selectedSummary.status !== "resolved" ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void updateThreadStatus("resolved")}
                    >
                      Tandai selesai
                    </Button>
                  ) : (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void updateThreadStatus("open")}
                    >
                      Buka lagi
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              <CardTitle>Percakapan</CardTitle>
            )}
          </CardHeader>
          <CardContent className="flex min-h-0 flex-1 flex-col gap-3 pt-4">
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
              {!selectedId ? (
                <EmptyState
                  icon={<MessageCircle className="h-6 w-6" />}
                  title="Pilih percakapan"
                  description="Pilih salah satu chat di inbox untuk membaca pesan."
                />
              ) : detailLoading ? (
                <div className="space-y-2">
                  {[0, 1, 2, 3].map((key) => <Skeleton key={key} className="h-10 w-full" />)}
                </div>
              ) : (detail?.messages.length ?? 0) === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">
                  Belum ada pesan. Tulis pesan pertama untuk pelanggan.
                </p>
              ) : (
                detail?.messages.map((message) => {
                  const mine = message.sender === "store";
                  return (
                    <div
                      key={message.id}
                      className={`flex ${mine ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm ${
                          mine
                            ? "bg-brand-600 text-white"
                            : message.sender === "system"
                              ? "bg-slate-100 text-slate-600"
                              : "bg-slate-100 text-slate-900"
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words">{message.body}</p>
                        <p className={`mt-1 text-[10px] ${mine ? "text-white/70" : "text-slate-500"}`}>
                          {message.sender === "store" ? "Toko" : message.sender === "customer" ? "Pelanggan" : "Sistem"}
                          {" · "}
                          {formatDateTime(message.created_at)}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={endRef} />
            </div>

            {selectedId ? (
              <div className="flex items-end gap-2 border-t border-slate-100 pt-3">
                <textarea
                  className="min-h-11 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                  rows={2}
                  placeholder="Tulis balasan..."
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      void sendMessage();
                    }
                  }}
                />
                <Button
                  onClick={() => void sendMessage()}
                  disabled={sending || !draft.trim()}
                >
                  <Send className="h-4 w-4" />
                  {sending ? "..." : "Kirim"}
                </Button>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
