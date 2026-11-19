import { createHash, randomBytes } from "crypto";
/**
 * Authentication routes.
 *
 * POST /api/v1/auth/register/tourist
 * POST /api/v1/auth/register/provider
 * POST /api/v1/auth/login
 * POST /api/v1/auth/refresh
 * POST /api/v1/auth/logout
 */

import { Router, Request, Response } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from "../lib/jwt";
import { validate } from "../middleware/validate.middleware";
import { sendPasswordResetEmail } from "../services/email.service";

const router = Router();

// ─── Cookie config ─────────────────────────────────────────────────────────────

const REFRESH_COOKIE = "refresh_token";
function hashRefreshToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function setRefreshCookie(res: Response, token: string): void {
  res.cookie(REFRESH_COOKIE, token, {
    httpOnly: true,
    secure: process.env["NODE_ENV"] === "production",
    // "lax" allows the cookie to be sent on cross-origin requests initiated
    // by top-level navigation and same-site POSTs, while still protecting
    // against CSRF. "strict" blocks cross-origin cookie delivery entirely,
    // which breaks the frontend (port 3000) calling the backend (port 4000).
    sameSite: "lax",
    path: "/",
  });
}

function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE, {
    path: "/",
    httpOnly: true,
    secure: process.env["NODE_ENV"] === "production",
    sameSite: "lax",
  });
}

// ─── Zod schemas ───────────────────────────────────────────────────────────────

const registerTouristSchema = z.object({
  email: z
    .string()
    .email()
    .transform((value) => value.trim().toLowerCase()),
  password: z
    .string()
    .min(12)
    .max(128)
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/,
      "Password must include uppercase, lowercase, number, and symbol.",
    ),
  name: z.string().min(1),
  age: z.number().int().min(0).max(120).optional(),
  preferredActivities: z.array(z.string()).default([]),
  budgetMin: z.number().optional(),
  budgetMax: z.number().optional(),
  preferredDateFrom: z.string().datetime().optional(),
  preferredDateTo: z.string().datetime().optional(),
  preferredDestinations: z.array(z.string()).default([]),
});

const registerProviderSchema = z.object({
  email: z
    .string()
    .email()
    .transform((value) => value.trim().toLowerCase()),
  password: z
    .string()
    .min(12)
    .max(128)
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/,
      "Password must include uppercase, lowercase, number, and symbol.",
    ),
  businessName: z.string().min(1),
  businessType: z.enum(["HOTEL", "TOUR_OPERATOR", "TRANSPORTATION"]),
  contactEmail: z.string().email(),
  contactPhone: z.string().min(1),
  address: z.string().optional(),
  docUrls: z.array(z.string().url()).default([]),
});

const loginSchema = z.object({
  email: z
    .string()
    .email()
    .transform((value) => value.trim().toLowerCase()),
  password: z.string().min(1),
});
const forgotPasswordSchema = z.object({
  email: z
    .string()
    .email()
    .transform((value) => value.trim().toLowerCase()),
});
const resetPasswordSchema = z.object({
  token: z.string().min(32).max(256),
  password: z
    .string()
    .min(12)
    .max(128)
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/,
      "Password must include uppercase, lowercase, number, and symbol.",
    ),
});

// ─── POST /register/tourist ────────────────────────────────────────────────────

router.post(
  "/register/tourist",
  validate(registerTouristSchema),
  async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof registerTouristSchema>;

    const exists = await prisma.user.findFirst({
      where: { email: { equals: body.email, mode: "insensitive" } },
    });
    if (exists) {
      res.status(409).json({
        success: false,
        error: {
          code: "DUPLICATE_EMAIL",
          message: "Email is already registered.",
        },
      });
      return;
    }

    const passwordHash = await bcrypt.hash(body.password, 12);

    const user = await prisma.user.create({
      data: {
        email: body.email,
        passwordHash,
        role: "TOURIST",
        tourist: {
          create: {
            name: body.name,
            age: body.age,
            preferredActivities: body.preferredActivities,
            budgetMin: body.budgetMin,
            budgetMax: body.budgetMax,
            preferredDateFrom: body.preferredDateFrom
              ? new Date(body.preferredDateFrom)
              : undefined,
            preferredDateTo: body.preferredDateTo
              ? new Date(body.preferredDateTo)
              : undefined,
            preferredDestinations: body.preferredDestinations,
          },
        },
      },
      include: { tourist: true },
    });

    res.status(201).json({
      success: true,
      data: {
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
          tourist: user.tourist,
        },
      },
    });
  },
);

// ─── POST /register/provider ───────────────────────────────────────────────────

router.post(
  "/register/provider",
  validate(registerProviderSchema),
  async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof registerProviderSchema>;

    const exists = await prisma.user.findFirst({
      where: { email: { equals: body.email, mode: "insensitive" } },
    });
    if (exists) {
      res.status(409).json({
        success: false,
        error: {
          code: "DUPLICATE_EMAIL",
          message: "Email is already registered.",
        },
      });
      return;
    }

    const passwordHash = await bcrypt.hash(body.password, 12);

    const user = await prisma.user.create({
      data: {
        email: body.email,
        passwordHash,
        role: "SERVICE_PROVIDER",
        serviceProvider: {
          create: {
            businessName: body.businessName,
            businessType: body.businessType,
            contactEmail: body.contactEmail,
            contactPhone: body.contactPhone,
            address: body.address,
            docUrls: body.docUrls,
            status: "PENDING",
          },
        },
      },
      include: { serviceProvider: true },
    });

    res.status(201).json({
      success: true,
      data: {
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
          serviceProvider: user.serviceProvider,
        },
      },
    });
  },
);

// Request a one-time password reset link. The same response is used for known and unknown emails.
router.post(
  "/forgot-password",
  validate(forgotPasswordSchema),
  async (req: Request, res: Response) => {
    const { email } = req.body as z.infer<typeof forgotPasswordSchema>;
    const user = await prisma.user.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
    });
    if (user && user.isActive) {
      await prisma.$executeRaw`DELETE FROM "PasswordResetToken" WHERE "userId" = ${user.id}`;
      const rawToken = randomBytes(32).toString("hex");
      const tokenHash = hashRefreshToken(rawToken);
      await prisma.$executeRaw`INSERT INTO "PasswordResetToken" ("userId", "tokenHash", "expiresAt") VALUES (${user.id}, ${tokenHash}, ${new Date(Date.now() + 30 * 60 * 1000)})`;
      const appUrl = (
        process.env["APP_URL"] ??
        process.env["FRONTEND_URL"] ??
        "http://localhost:3333"
      ).replace(/\/$/, "");
      const resetUrl = `${appUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;
      void sendPasswordResetEmail(email, resetUrl).catch((error: unknown) => {
        // Keep the API response identical for registered and unregistered addresses;
        // the user-facing message must not disclose account existence or provider details.
        console.error(
          "[auth] Password reset email delivery failed:",
          error instanceof Error ? error.message : "unknown email error",
        );
      });
    }
    res.json({
      success: true,
      data: {
        message:
          "If an account matches that email, a password reset link has been sent.",
      },
    });
  },
);

router.post(
  "/reset-password",
  validate(resetPasswordSchema),
  async (req: Request, res: Response) => {
    const { token, password } = req.body as z.infer<typeof resetPasswordSchema>;
    const tokenHash = hashRefreshToken(token);
    const records = await prisma.$queryRaw<
      Array<{ id: string; userId: string; expiresAt: Date }>
    >`SELECT "id", "userId", "expiresAt" FROM "PasswordResetToken" WHERE "tokenHash" = ${tokenHash} LIMIT 1`;
    const record = records[0];
    if (!record || record.expiresAt <= new Date()) {
      res.status(400).json({
        success: false,
        error: {
          code: "RESET_LINK_INVALID",
          message: "This reset link is invalid or expired. Request a new one.",
        },
      });
      return;
    }
    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.$transaction([
      prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      }),
      prisma.$executeRaw`DELETE FROM "PasswordResetToken" WHERE "userId" = ${record.userId}`,
      prisma.refreshToken.deleteMany({ where: { userId: record.userId } }),
    ]);
    clearRefreshCookie(res);
    res.json({
      success: true,
      data: {
        message: "Password changed. Please sign in with your new password.",
      },
    });
  },
);

// ─── POST /login ───────────────────────────────────────────────────────────────

router.post(
  "/login",
  validate(loginSchema),
  async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof loginSchema>;

    const user = await prisma.user.findFirst({
      where: { email: { equals: body.email, mode: "insensitive" } },
      include: { tourist: true, serviceProvider: true },
    });

    if (!user) {
      res.status(401).json({
        success: false,
        error: { code: "UNAUTHORIZED", message: "Invalid email or password." },
      });
      return;
    }

    if (!user.isActive) {
      res.status(401).json({
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Account has been deactivated.",
        },
      });
      return;
    }

    const valid = await bcrypt.compare(body.password, user.passwordHash);
    if (!valid) {
      res.status(401).json({
        success: false,
        error: { code: "UNAUTHORIZED", message: "Invalid email or password." },
      });
      return;
    }

    const payload = { id: user.id, role: user.role };
    const accessToken = signAccessToken(payload);
    const refreshToken = signRefreshToken(payload);

    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        token: hashRefreshToken(refreshToken),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    setRefreshCookie(res, refreshToken);

    res.json({
      success: true,
      data: {
        accessToken,
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
          tourist: user.tourist,
          serviceProvider: user.serviceProvider,
        },
      },
    });
  },
);

// ─── POST /refresh ─────────────────────────────────────────────────────────────

router.post("/refresh", async (req: Request, res: Response) => {
  const token: string | undefined = req.cookies[REFRESH_COOKIE];

  if (!token) {
    res.status(401).json({
      success: false,
      error: { code: "UNAUTHORIZED", message: "Refresh token not provided." },
    });
    return;
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(token);
  } catch {
    clearRefreshCookie(res);
    res.status(401).json({
      success: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Invalid or expired refresh token.",
      },
    });
    return;
  }

  const stored = await prisma.refreshToken.findUnique({
    where: { token: hashRefreshToken(token) },
  });
  if (!stored || stored.expiresAt < new Date()) {
    clearRefreshCookie(res);
    res.status(401).json({
      success: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Refresh token revoked or expired.",
      },
    });
    return;
  }

  const payload = { id: decoded.id, role: decoded.role };
  const newAccessToken = signAccessToken(payload);
  const newRefreshToken = signRefreshToken(payload);

  // Rotate atomically: delete old token and insert new one in a single
  // transaction. This prevents the React StrictMode double-invoke race where
  // two concurrent requests both read the same token, both delete it, and
  // then both try to insert — causing a unique-constraint 500 on the second.
  try {
    await prisma.$transaction([
      prisma.refreshToken.delete({ where: { token: hashRefreshToken(token) } }),
      prisma.refreshToken.create({
        data: {
          userId: decoded.id,
          token: hashRefreshToken(newRefreshToken),
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      }),
    ]);
  } catch {
    // Another concurrent request already rotated this token — treat as expired
    clearRefreshCookie(res);
    res.status(401).json({
      success: false,
      error: { code: "UNAUTHORIZED", message: "Refresh token already used." },
    });
    return;
  }

  setRefreshCookie(res, newRefreshToken);

  // Fetch the user so we can return role + profile in the response.
  // The frontend's AuthProvider and api.ts interceptor both need role.
  const user = await prisma.user.findUnique({
    where: { id: decoded.id },
    include: { tourist: true, serviceProvider: true },
  });

  if (!user || !user.isActive) {
    await prisma.refreshToken.deleteMany({ where: { userId: decoded.id } });
    clearRefreshCookie(res);
    res.status(401).json({
      success: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Account is unavailable. Please sign in again.",
      },
    });
    return;
  }
  res.json({
    success: true,
    data: {
      accessToken: newAccessToken,
      user: user
        ? {
            id: user.id,
            email: user.email,
            role: user.role,
            tourist: user.tourist,
            serviceProvider: user.serviceProvider,
          }
        : null,
    },
  });
});

// ─── POST /logout ──────────────────────────────────────────────────────────────

router.post("/logout", async (req: Request, res: Response) => {
  const token: string | undefined = req.cookies[REFRESH_COOKIE];

  if (token) {
    await prisma.refreshToken
      .deleteMany({ where: { token: hashRefreshToken(token) } })
      .catch(() => {
        // Ignore if token doesn't exist
      });
  }

  clearRefreshCookie(res);
  res.json({ success: true, data: { message: "Logged out successfully." } });
});

export default router;
