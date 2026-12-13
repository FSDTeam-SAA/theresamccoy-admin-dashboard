import { io, type Socket } from "socket.io-client";

/** Server -> client events (push-only; the client never emits). See backend docs/realtime.md. */
export type RealtimeEvents = {
  notification: Record<string, unknown>;
  message: { engagementId: string };
  support: { userId: string };
  engagement: { engagementId: string; kind: string };
};
export type RealtimeEventName = keyof RealtimeEvents;

const EVENT_NAMES: RealtimeEventName[] = [
  "notification",
  "message",
  "support",
  "engagement",
];

export const RECONNECT_BASE_MS = 1_000;
export const RECONNECT_MAX_MS = 30_000;
/** Consecutive failed attempts before we stop trying (REST polling still works). */
export const MAX_FAILED_ATTEMPTS = 8;

/** Socket.IO connects to the API origin, not the `/api/v1` path. */
export function realtimeOrigin(): string | null {
  const base = process.env.NEXT_PUBLIC_BACKEND_API_URL;
  if (!base) return null;
  try {
    return new URL(base).origin;
  } catch {
    return null;
  }
}

export type RealtimeOptions = {
  origin: string;
  /** Returns a fresh access token, or undefined when signed out. */
  getToken: () => Promise<string | undefined>;
  onConnectionChange: (connected: boolean) => void;
  onEvent: <K extends RealtimeEventName>(
    event: K,
    payload: RealtimeEvents[K],
  ) => void;
};

/**
 * Keeps one authenticated socket alive. Reconnection is manual so every attempt
 * uses a fresh access token (the server drops the socket when it expires and
 * emits `unauthorized` for refused tokens). Only the access token is sent.
 * Returns a function that closes the connection for good.
 */
export function startRealtime(options: RealtimeOptions): () => void {
  let stopped = false;
  let failures = 0;
  let socket: Socket | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const teardown = () => {
    if (!socket) return;
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  };

  const retry = () => {
    if (stopped) return;
    options.onConnectionChange(false);
    teardown();
    failures += 1;
    if (failures > MAX_FAILED_ATTEMPTS) return;
    const delay = Math.min(
      RECONNECT_BASE_MS * 2 ** (failures - 1),
      RECONNECT_MAX_MS,
    );
    clearTimeout(timer);
    timer = setTimeout(() => void connect(), delay);
  };

  const connect = async () => {
    if (stopped) return;
    let token: string | undefined;
    try {
      token = await options.getToken();
    } catch {
      token = undefined;
    }
    if (stopped) return;
    if (!token) return retry();

    const next = io(options.origin, {
      auth: { token },
      transports: ["websocket"],
      reconnection: false,
    });
    socket = next;
    next.on("connect", () => {
      failures = 0;
      options.onConnectionChange(true);
    });
    next.on("disconnect", retry);
    next.on("connect_error", retry);
    next.on("unauthorized", retry);
    for (const name of EVENT_NAMES) {
      next.on(name, (payload: RealtimeEvents[typeof name]) =>
        options.onEvent(name, payload),
      );
    }
  };

  void connect();

  return () => {
    stopped = true;
    clearTimeout(timer);
    teardown();
    options.onConnectionChange(false);
  };
}
