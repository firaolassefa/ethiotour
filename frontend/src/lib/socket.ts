/**
 * Socket.io client factory.
 * Full implementation in task 15.2 — scaffold only.
 */

import { io, Socket } from "socket.io-client";
import type { Notification } from "@/types";

let socket: Socket | null = null;

const SOCKET_URL =
  process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:4000";

export function connectSocket(accessToken: string): Socket {
  if (socket?.connected) return socket;

  socket = io(SOCKET_URL, {
    auth: { token: accessToken },
    autoConnect: true,
    reconnectionAttempts: 5,
  });

  return socket;
}

export function onNotification(
  callback: (notification: Notification) => void
): void {
  socket?.on("notification", callback);
}

export function disconnectSocket(): void {
  socket?.disconnect();
  socket = null;
}
