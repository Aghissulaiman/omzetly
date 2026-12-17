"use client";

export type RealtimeMessage = {
  type: "connected" | "pong" | "data-changed";
  entity?: string;
  action?: string;
  at?: string;
};

type Listener = (message: RealtimeMessage) => void;

const listeners = new Set<Listener>();
let socket: WebSocket | null = null;
let reconnectTimer: number | null = null;
let attempt = 0;
let connecting = false;

function scheduleReconnect() {
  if (listeners.size === 0 || reconnectTimer !== null) return;
  attempt += 1;
  const delay = Math.min(15_000, 1_000 * 2 ** Math.min(attempt, 4));
  reconnectTimer = window.setTimeout(() => {
    reconnectTimer = null;
    void connect();
  }, delay);
}

async function connect() {
  if (connecting || socket || listeners.size === 0) return;
  connecting = true;
  try {
    const response = await fetch("/api/realtime/token", { cache: "no-store" });
    if (!response.ok) throw new Error("Realtime token unavailable");
    const payload = (await response.json()) as {
      data?: { token?: string; url?: string };
    };
    const token = payload.data?.token;
    const baseUrl = payload.data?.url;
    if (!token || !baseUrl) throw new Error("Realtime configuration missing");

    const ws = new WebSocket(
      `${baseUrl}?token=${encodeURIComponent(token)}`,
    );
    socket = ws;

    ws.onopen = () => {
      attempt = 0;
    };

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(String(event.data)) as RealtimeMessage;
        if (!message?.type) return;
        listeners.forEach((listener) => listener(message));
      } catch {
        // Abaikan pesan yang bukan JSON.
      }
    };

    ws.onerror = () => {
      ws.close();
    };

    ws.onclose = () => {
      if (socket === ws) socket = null;
      scheduleReconnect();
    };
  } catch {
    scheduleReconnect();
  } finally {
    connecting = false;
  }
}

/** Langganan event perubahan data. Koneksi ditutup saat subscriber terakhir keluar. */
export function subscribeRealtime(listener: Listener): () => void {
  listeners.add(listener);
  void connect();

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      socket?.close();
      socket = null;
      attempt = 0;
    }
  };
}

const RELEVANT_ENTITIES = new Set([
  "products",
  "product_categories",
  "ingredients",
  "stock_movements",
  "sales",
  "purchases",
  "recipes",
  "unit_conversions",
  "waste",
]);

export function isDataChange(
  message: RealtimeMessage,
  entities?: readonly string[],
): boolean {
  if (message.type !== "data-changed" || !message.entity) return false;
  if (!RELEVANT_ENTITIES.has(message.entity)) return false;
  if (!entities || entities.length === 0) return true;
  return entities.includes(message.entity);
}
