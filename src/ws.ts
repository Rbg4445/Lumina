import { config } from './config';
import type { EventCallback, User } from './types';

type ListenerMap = Record<string, EventCallback[]>;

let ws: WebSocket | null = null;
const listeners: ListenerMap = {};
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let currentUser: User | null = null;
let onConnectedCallback: (() => void) | null = null;
let messageQueue: { type: string; payload?: Record<string, unknown> }[] = [];
let isAuthenticated = false;

const HEARTBEAT_INTERVAL_MS = 25000;

function logWS(msg: string) {
  console.log('[WS] ' + msg);
  if (typeof window !== 'undefined' && (window as any).electronAPI?.logVoice) {
    (window as any).electronAPI.logVoice('[WS_CLIENT] ' + msg);
  }
}

let pingTimer: ReturnType<typeof setInterval> | null = null;
let reconnectDelay = 3000;
const MAX_RECONNECT_DELAY = 30000;

function normalizeWsUrl(rawUrl: string): string {
  if (rawUrl.startsWith('ws://rbgprojects.xyz')) {
    return `wss://${rawUrl.slice('ws://'.length)}`;
  }
  return rawUrl;
}

function connect(onOpen?: () => void) {
  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return;

  onConnectedCallback = onOpen || null;
  const safeWsUrl = normalizeWsUrl(config.wsUrl);
  logWS(`Attempting to connect to: ${safeWsUrl}`);
  ws = new WebSocket(safeWsUrl);

  ws.onopen = () => {
    logWS('Connected to server successfully');
    reconnectDelay = 3000;
    isAuthenticated = false; // Reset auth state on each new connection
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (pingTimer) {
      clearInterval(pingTimer);
      pingTimer = null;
    }
    // Start heartbeat to prevent silent proxy timeouts
    pingTimer = setInterval(() => {
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'ping' }));
      }
    }, HEARTBEAT_INTERVAL_MS);
    if (onConnectedCallback) onConnectedCallback();
    emit('connected', {});
    // Do NOT flush queue here - wait for auth success
  };

  ws.onmessage = (e: MessageEvent) => {
    try {
      const pkt = JSON.parse(e.data);
      emit(pkt.type, pkt.payload ?? pkt);
    } catch (err) {
      console.error('[WS] Parse error:', err);
    }
  };

  ws.onclose = (e) => {
    logWS(`Disconnected, code: ${e.code}, clean: ${e.wasClean}, reason: ${e.reason || 'none'}`);
    emit('disconnected', {});
    // Mevcut reconnect timer varsa temizle (çift timer oluşmasın)
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (pingTimer) {
      clearInterval(pingTimer);
      pingTimer = null;
    }
    // Exponential backoff: 3s → 6s → 12s → max 30s
    logWS(`Reconnecting in ${reconnectDelay / 1000}s...`);
    reconnectTimer = setTimeout(() => {
      reconnectDelay = Math.min(reconnectDelay * 2, MAX_RECONNECT_DELAY);
      connect();
    }, reconnectDelay);
  };

  ws.onerror = (e: Event) => {
    logWS('WebSocket error occurred');
  };
}

function send(type: string, payload?: Record<string, unknown>) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type, payload }));
  } else {
    // Don't queue auth messages, they get re-sent on reconnect via 'connected' event
    if (type !== 'login' && type !== 'register') {
      console.warn('[WS] Not connected, queueing message:', type);
      messageQueue.push({ type, payload });
    }
  }
}

// Call this after successful login to flush any queued messages
function setAuthenticated() {
  isAuthenticated = true;
  flushQueue();
}

function flushQueue() {
  if (messageQueue.length === 0) return;
  logWS(`Flushing ${messageQueue.length} queued messages`);
  const queue = messageQueue;
  messageQueue = [];
  for (const msg of queue) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: msg.type, payload: msg.payload }));
    }
  }
}

function on<T = unknown>(event: string, cb: EventCallback<T>): () => void {
  if (!listeners[event]) listeners[event] = [];
  listeners[event].push(cb as EventCallback);
  return () => off(event, cb as EventCallback);
}

function off(event: string, cb: EventCallback) {
  if (!listeners[event]) return;
  listeners[event] = listeners[event].filter(fn => fn !== cb);
}

function emit(event: string, data: unknown) {
  (listeners[event] || []).forEach(cb => cb(data));
}

function once<T = unknown>(event: string, cb: EventCallback<T>): () => void {
  const unsub = on<T>(event, (data) => {
    unsub();
    cb(data);
  });
  return unsub;
}

function isConnected(): boolean {
  return ws !== null && ws.readyState === WebSocket.OPEN;
}

function setCurrentUser(user: User | null) {
  currentUser = user;
}
function getCurrentUser(): User | null {
  return currentUser;
}

export default { connect, send, on, once, off, isConnected, setCurrentUser, getCurrentUser, flushQueue, setAuthenticated };
