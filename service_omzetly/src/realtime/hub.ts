import type { IncomingMessage, Server } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocket, WebSocketServer } from 'ws';
import { logger } from '../common/logger';
import { verifyAccessToken } from '../middleware/authenticate';

const PATH = '/ws';
const tenantsBySocket = new WeakMap<WebSocket, string>();
const socketsByTenant = new Map<string, Set<WebSocket>>();

const wss = new WebSocketServer({ noServer: true });

function reject(socket: Duplex): void {
  socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
  socket.destroy();
}

/**
 * Attaches a tenant-scoped WebSocket endpoint to the HTTP server.
 * Clients authenticate with the same access token used by the REST API,
 * passed as `?token=` (browsers cannot set Authorization headers on WS).
 */
export function attachRealtime(server: Server): void {
  server.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (url.pathname !== PATH) return;

    const token = url.searchParams.get('token');
    let tenantId = '';
    try {
      if (!token) throw new Error('missing token');
      const payload = verifyAccessToken(token);
      if (payload.scope === 'platform') throw new Error('platform token');
      tenantId = payload.tid ?? '';
      if (!tenantId) throw new Error('missing tenant');
    } catch {
      reject(socket);
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      tenantsBySocket.set(ws, tenantId);
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', (ws) => {
    const tenantId = tenantsBySocket.get(ws);
    if (!tenantId) {
      ws.close();
      return;
    }

    const sockets = socketsByTenant.get(tenantId) ?? new Set<WebSocket>();
    sockets.add(ws);
    socketsByTenant.set(tenantId, sockets);
    logger.info({ tenantId }, 'Realtime client connected');

    ws.send(JSON.stringify({ type: 'connected', at: new Date().toISOString() }));

    // Keep intermediaries from closing idle connections.
    const heartbeat = setInterval(() => {
      if (ws.readyState !== WebSocket.OPEN) {
        clearInterval(heartbeat);
        return;
      }
      ws.ping();
    }, 30_000);
    heartbeat.unref();

    ws.on('message', (raw) => {
      try {
        const message = JSON.parse(String(raw)) as { type?: string };
        if (message.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', at: new Date().toISOString() }));
        }
      } catch {
        // Ignore malformed client messages.
      }
    });

    ws.on('close', () => {
      clearInterval(heartbeat);
      sockets.delete(ws);
      if (sockets.size === 0) socketsByTenant.delete(tenantId);
    });

    ws.on('error', () => {
      clearInterval(heartbeat);
      sockets.delete(ws);
      if (sockets.size === 0) socketsByTenant.delete(tenantId);
    });
  });
}

export type RealtimeEvent = {
  type: 'data-changed';
  entity: string;
  action: string;
  at: string;
};

/** Broadcasts a data-change notification to every socket of a tenant. */
export function broadcastTenant(
  tenantId: string,
  entity: string,
  action: string,
): void {
  const sockets = socketsByTenant.get(tenantId);
  if (!sockets || sockets.size === 0) return;

  const message = JSON.stringify({
    type: 'data-changed',
    entity,
    action,
    at: new Date().toISOString(),
  } satisfies RealtimeEvent);

  for (const ws of sockets) {
    if (ws.readyState === WebSocket.OPEN) ws.send(message);
  }
}
