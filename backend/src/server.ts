/**
 * HTTP server entry point.
 *
 * Imports env.ts first to validate all environment variables before anything
 * else runs. Then creates the HTTP server, attaches Socket.io, and starts
 * listening.
 */

// Must be the very first import so env vars are validated before any other
// module reads process.env.
import "./env";

import http from "http";
import app from "./app";
import { env } from "./env";
import { initSocket } from "./socket/notification.gateway";

const httpServer = http.createServer(app);

// Attach Socket.io for real-time notifications
initSocket(httpServer);

httpServer.listen(env.PORT, () => {
  console.log(
    `[server] ✅ Smart Tourism API listening on port ${env.PORT} (${env.NODE_ENV})`
  );
});

// Graceful shutdown
function shutdown(signal: string): void {
  console.log(`[server] ${signal} received — shutting down gracefully…`);
  httpServer.close(() => {
    console.log("[server] HTTP server closed.");
    process.exit(0);
  });

  // Force exit after 10 s if server hasn't closed
  setTimeout(() => {
    console.error("[server] Forced shutdown after timeout.");
    process.exit(1);
  }, 10_000);
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

export { httpServer };
