/**
 * Role-Based Access Control (RBAC) middleware factory.
 *
 * Usage:
 *   router.get("/admin/users", authMiddleware, requireRole("ADMIN"), handler);
 *
 * Returns 403 FORBIDDEN when the authenticated user's role is not in the
 * allowed list.
 */

import { Request, Response, NextFunction } from "express";

export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: { code: "UNAUTHORIZED", message: "Not authenticated." },
      });
      return;
    }

    if (!roles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        error: {
          code: "FORBIDDEN",
          message: `Access denied. Required role(s): ${roles.join(", ")}.`,
        },
      });
      return;
    }

    next();
  };
}
