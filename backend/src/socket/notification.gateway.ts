/**
 * Socket.io notification gateway.
 *
 * Initializes the Socket.io server, authenticates connections via JWT,
 * joins authenticated users to their personal room (user:{userId}),
 * and exports emitToUser for sending targeted notifications.
 */

import { Server as HttpServer } from "http";
import { Server as SocketServer, Socket } from "socket.io";
import { verifyAccessToken } from "../lib/jwt";

// ─── Module-level Socket.io instance ──────────────────────────────────────────

let io: SocketServer | null = null;

// ─── initSocket ───────────────────────────────────────────────────────────────

export function initSocket(httpServer: HttpServer): SocketServer {
  // Accept both localhost and 127.0.0.1 variants so the browser doesn't get
  // blocked regardless of which hostname it uses.
  const frontendUrl = process.env["FRONTEND_URL"] ?? "http://localhost:3333";
  const allowedOrigins = Array.from(
    new Set([
      frontendUrl,
      frontendUrl.replace("127.0.0.1", "localhost"),
      frontendUrl.replace("localhost", "127.0.0.1"),
      "http://localhost:3333",
      "http://127.0.0.1:3333",
    ])
  );

  io = new SocketServer(httpServer, {
    cors: {
      origin: allowedOrigins,
      credentials: true,
    },
  });

  // JWT authentication middleware
  io.use((socket: Socket, next) => {
    const token = socket.handshake.auth["token"] as string | undefined;

    if (!token) {
      return next(new Error("Authentication token required."));
    }

    try {
      const decoded = verifyAccessToken(token);
      // Attach user data to socket
      (socket as Socket & { data: { userId: string; role: string } }).data = {
        userId: decoded.id,
        role: decoded.role,
      };
      next();
    } catch {
      next(new Error("Invalid or expired token."));
    }
  });

  io.on("connection", (socket: Socket) => {
    const { userId } =
      (socket as Socket & { data: { userId: string } }).data ?? {};

    if (userId) {
      const room = `user:${userId}`;
      void socket.join(room);
      console.log(`[socket] User ${userId} joined room ${room}`);
    }

    socket.on("disconnect", () => {
      console.log(`[socket] Socket disconnected: ${socket.id}`);
    });
  });

  console.log("[socket] Socket.io notification gateway initialized.");
  return io;
}

// ─── emitToUser ───────────────────────────────────────────────────────────────

export function emitToUser(userId: string, payload: unknown): void {
  if (!io) {
    // Socket.io not initialized (e.g., during tests)
    return;
  }

  io.to(`user:${userId}`).emit("notification", payload);
}
