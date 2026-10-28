/**
 * Zod request body validation middleware factory.
 *
 * Usage:
 *   router.post("/", validate(myZodSchema), handler);
 *
 * Returns 400 VALIDATION_ERROR with per-field details on failure.
 */

import { Request, Response, NextFunction } from "express";
import { ZodSchema, ZodError } from "zod";

export function validate(schema: ZodSchema) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      const details = buildDetails(result.error);
      res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Request validation failed.",
          details,
        },
      });
      return;
    }

    // Replace req.body with the parsed (and coerced) value.
    req.body = result.data;
    next();
  };
}

function buildDetails(error: ZodError): Record<string, string[]> {
  const details: Record<string, string[]> = {};

  for (const issue of error.issues) {
    const path = issue.path.join(".") || "_root";
    if (!details[path]) details[path] = [];
    details[path].push(issue.message);
  }

  return details;
}
