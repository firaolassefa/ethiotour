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

const router = Router();

// ─── Cookie config ─────────────────────────────────────────────────────────────

const REFRESH_COOKIE = "refresh_token";

function setRefreshCookie(res: Response, token: string): void {
  res.cookie(REFRESH_COOKIE, token, {
    httpOnly: true,
    secure: process.env["NODE_ENV"] === "production",
    // "lax" allows the cookie to be sent on cross-origin requests initiated
    // by top-level navigation and same-site POSTs, while still protecting
    // against CSRF. "strict" blocks cross-origin cookie delivery entirely,
    // which breaks the frontend (port 3000) calling the backend (port 4000).
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in ms
  });
}

function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE);
}

// ─── Zod schemas ───────────────────────────────────────────────────────────────

const registerTouristSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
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
  email: z.string().email(),
  password: z.string().min(8),
  businessName: z.string().min(1),
  businessType: z.enum(["HOTEL", "TOUR_OPERATOR", "TRANSPORTATION"]),
  contactEmail: z.string().email(),
  contactPhone: z.string().min(1),
  address: z.string().optional(),
  docUrls: z.array(z.string().url()).default([]),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

// ─── POST /register/tourist ────────────────────────────────────────────────────

router.post(
  "/register/tourist",
  validate(registerTouristSchema),
  async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof registerTouristSchema>;

    const exists = await prisma.user.findUnique({ where: { email: body.email } });
    if (exists) {
      res.status(409).json({
        success: false,
        error: { code: "DUPLICATE_EMAIL", message: "Email is already registered." },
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

    const payload = { id: user.id, role: user.role };
    const accessToken = signAccessToken(payload);
    const refreshToken = signRefreshToken(payload);

    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        token: refreshToken,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    setRefreshCookie(res, refreshToken);

    res.status(201).json({
      success: true,
      data: {
        accessToken,
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
          tourist: user.tourist,
        },
      },
    });
  }
);

// ─── POST /register/provider ───────────────────────────────────────────────────

router.post(
  "/register/provider",
  validate(registerProviderSchema),
  async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof registerProviderSchema>;

    const exists = await prisma.user.findUnique({ where: { email: body.email } });
    if (exists) {
      res.status(409).json({
        success: false,
        error: { code: "DUPLICATE_EMAIL", message: "Email is already registered." },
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

    const payload = { id: user.id, role: user.role };
    const accessToken = signAccessToken(payload);
    const refreshToken = signRefreshToken(payload);

    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        token: refreshToken,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    setRefreshCookie(res, refreshToken);

    res.status(201).json({
      success: true,
      data: {
        accessToken,
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
          serviceProvider: user.serviceProvider,
        },
      },
    });
  }
);

// ─── POST /login ───────────────────────────────────────────────────────────────

router.post("/login", validate(loginSchema), async (req: Request, res: Response) => {
  const body = req.body as z.infer<typeof loginSchema>;

  const user = await prisma.user.findUnique({
    where: { email: body.email },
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
      error: { code: "UNAUTHORIZED", message: "Account has been deactivated." },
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
      token: refreshToken,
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
});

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
    res.status(401).json({
      success: false,
      error: { code: "UNAUTHORIZED", message: "Invalid or expired refresh token." },
    });
    return;
  }

  const stored = await prisma.refreshToken.findUnique({ where: { token } });
  if (!stored || stored.expiresAt < new Date()) {
    clearRefreshCookie(res);
    res.status(401).json({
      success: false,
      error: { code: "UNAUTHORIZED", message: "Refresh token revoked or expired." },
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
      prisma.refreshToken.delete({ where: { token } }),
      prisma.refreshToken.create({
        data: {
          userId: decoded.id,
          token: newRefreshToken,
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
    await prisma.refreshToken.deleteMany({ where: { token } }).catch(() => {
      // Ignore if token doesn't exist
    });
  }

  clearRefreshCookie(res);
  res.json({ success: true, data: { message: "Logged out successfully." } });
});

export default router;
