/**
 * Socket.io client for live notifications.
 */
import { io, Socket } from "socket.io-client";
import type { Notification } from "@/types";

let socket: Socket | null = null;
let currentAccessToken: string | null = null;

const notificationCallbacks = new Set<(notification: Notification) => void>();

const SOCKET_URL =
  process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:4000";

function dispatchNotification(notification: Notification): void {
  for (const callback of [...notificationCallbacks]) {
    callback(notification);
  }
}

export function connectSocket(accessToken: string): Socket {
  if (socket) {
    if (currentAccessToken !== accessToken) {
      // Update auth before reconnecting so the next handshake uses the latest token.
      socket.auth = { token: accessToken };
      currentAccessToken = accessToken;
      socket.disconnect();
      socket.connect();
    } else if (!socket.active) {
      // An intentional disconnect can be resumed without replacing the singleton.
      socket.connect();
    }

    return socket;
  }

  currentAccessToken = accessToken;
  socket = io(SOCKET_URL, {
    auth: { token: accessToken },
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: Infinity,
  });
  socket.on("notification", dispatchNotification);

  return socket;
}

export function onNotification(
  callback: (notification: Notification) => void,
): () => void {
  notificationCallbacks.add(callback);
  return () => notificationCallbacks.delete(callback);
}

export function disconnectSocket(): void {
  if (socket) {
    socket.off("notification", dispatchNotification);
    socket.disconnect();
    socket = null;
  }
  currentAccessToken = null;
  notificationCallbacks.clear();
}
