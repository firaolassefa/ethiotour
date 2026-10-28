/**
 * JWT authentication middleware.
 *
 * Reads the access token from the `Authorization: Bearer <token>` header,
 * verifies it, and attaches `req.user = { id, role }` for downstream handlers.
 *
 * Returns 401 UNAUTHORIZED when the token is missing, malformed, or expired.
 */

import { Request, Response, NextFunction } from "express";
import { verifyAccessToken } from "../lib/jwt";

// ─── Extend Express Request ────────────────────────────────────────────────────

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: {
        id: string;
        role: string;
      };
    }
  }
}

// ─── Middleware ────────────────────────────────────────────────────────────────

export function authMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers["authorization"];

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({
      success: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Missing or malformed Authorization header.",
      },
    });
    return;
  }

  const token = authHeader.slice(7); // strip "Bearer "

  try {
    const decoded = verifyAccessToken(token);
    req.user = { id: decoded.id, role: decoded.role };
    next();
  } catch {
    res.status(401).json({
      success: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Invalid or expired access token.",
      },
    });
  }
}
