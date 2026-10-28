/**
 * Express application factory.
 *
 * Creates and configures the Express app with all global middleware and routes.
 * Kept separate from server.ts so the app can be imported in tests without
 * starting the HTTP/Socket.io server.
 */

import express, { NextFunction, Request, Response } from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import "express-async-errors";

import { env } from "./env";

// ─── Route imports ─────────────────────────────────────────────────────────────

import authRouter from "./routes/auth.routes";
import touristRouter from "./routes/tourist.routes";
import destinationRouter from "./routes/destination.routes";
import searchRouter from "./routes/search.routes";
import bookingRouter from "./routes/booking.routes";
import reviewRouter from "./routes/review.routes";
import providerRouter, { providerGuidesRouter } from "./routes/provider.routes";
import adminRouter from "./routes/admin.routes";
import aiRouter from "./routes/ai.routes";
import paymentRouter from "./routes/payment.routes";
import { guideProviderRouter, guidePublicRouter } from "./routes/guide.routes";

// ─── App ───────────────────────────────────────────────────────────────────────

const app = express();

// ─── Security & utility middleware ────────────────────────────────────────────

app.use(helmet());

app.use(
  cors({
    origin: function(origin, callback) {
      // Allow requests with no origin (mobile apps, curl, etc.)
      if (!origin) return callback(null, true);
      const allowed = [
        process.env["FRONTEND_URL"] ?? "http://127.0.0.1:3333",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3001",
        "http://localhost:3333",
        "http://127.0.0.1:3333",
      ];
      if (allowed.includes(origin)) {
        callback(null, true);
      } else {
        callback(null, true); // allow all in development
      }
    },
    credentials: true,
  })
);

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

if (env.NODE_ENV !== "test") {
  app.use(morgan(env.NODE_ENV === "production" ? "combined" : "dev"));
}

// ─── Health check ─────────────────────────────────────────────────────────────

app.get("/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// ─── API routes ───────────────────────────────────────────────────────────────

app.use("/api/v1/auth", authRouter);
app.use("/api/v1/tourist", touristRouter);
app.use("/api/v1/destinations", destinationRouter);
app.use("/api/v1/search", searchRouter);

// Booking router handles both /api/v1/bookings and /api/v1/provider/bookings
app.use("/api/v1", bookingRouter);

app.use("/api/v1/reviews", reviewRouter);
app.use("/api/v1/provider", providerRouter);
app.use("/api/v1/provider/guides", providerGuidesRouter);
app.use("/api/v1/admin", adminRouter);

// AI router handles /api/v1/ai/* and /api/v1/language/translate
app.use("/api/v1/ai", aiRouter);
app.use("/api/v1/language", aiRouter);
app.use("/api/v1/payments", paymentRouter);
app.use("/api/v1/provider/guides", guideProviderRouter);
app.use("/api/v1/guides", guidePublicRouter);

// ─── 404 handler ──────────────────────────────────────────────────────────────

app.use((_req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: {
      code: "NOT_FOUND",
      message: "The requested endpoint does not exist.",
    },
  });
});

// ─── Global error handler ─────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error("[app] Unhandled error:", err);

  res.status(500).json({
    success: false,
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message:
        env.NODE_ENV === "production"
          ? "An unexpected error occurred. Please try again later."
          : err.message,
    },
  });
});

export default app;
