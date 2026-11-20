/**
 * Booking routes.
 *
 * POST   /api/v1/bookings                      — tourist (create)
 * DELETE /api/v1/bookings/:id                  — tourist (cancel)
 * PATCH  /api/v1/bookings/:id/accept           — provider
 * PATCH  /api/v1/bookings/:id/reject           — provider
 * GET    /api/v1/provider/bookings             — provider (list)
 */

import { Router, Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { authMiddleware } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/rbac.middleware";
import { validate } from "../middleware/validate.middleware";
import * as bookingService from "../services/booking.service";

const router = Router();

// ─── Zod schemas ───────────────────────────────────────────────────────────────

const createBookingSchema = z.object({
  listingId: z.string().uuid(),
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
  guestCount: z.number().int().min(1),
});

const rejectBookingSchema = z.object({
  reason: z.string().min(1),
});

// ─── POST /bookings ────────────────────────────────────────────────────────────

router.post(
  "/bookings",
  authMiddleware,
  requireRole("TOURIST"),
  validate(createBookingSchema),
  async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof createBookingSchema>;

    const tourist = await prisma.tourist.findUnique({
      where: { userId: req.user!.id },
    });

    if (!tourist) {
      res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Tourist profile not found." },
      });
      return;
    }

    try {
      const booking = await bookingService.createBooking({
        touristId: tourist.id,
        ...body,
      });
      res.status(201).json({ success: true, data: booking });
    } catch (err) {
      const e = err as { code?: string; status?: number; message: string };
      res.status(e.status ?? 500).json({
        success: false,
        error: { code: e.code ?? "INTERNAL_SERVER_ERROR", message: e.message },
      });
    }
  }
);

// ─── DELETE /bookings/:id (cancel) ────────────────────────────────────────────

router.delete(
  "/bookings/:id",
  authMiddleware,
  requireRole("TOURIST"),
  async (req: Request, res: Response) => {
    try {
      const booking = await bookingService.cancelBooking(
        req.params["id"]!,
        req.user!.id
      );
      res.json({ success: true, data: booking });
    } catch (err) {
      const e = err as { code?: string; status?: number; message: string };
      res.status(e.status ?? 500).json({
        success: false,
        error: { code: e.code ?? "INTERNAL_SERVER_ERROR", message: e.message },
      });
    }
  }
);

// ─── PATCH /bookings/:id/accept ────────────────────────────────────────────────

router.patch(
  "/bookings/:id/accept",
  authMiddleware,
  requireRole("SERVICE_PROVIDER"),
  async (req: Request, res: Response) => {
    try {
      const booking = await bookingService.acceptBooking(
        req.params["id"]!,
        req.user!.id
      );
      res.json({ success: true, data: booking });
    } catch (err) {
      const e = err as { code?: string; status?: number; message: string };
      res.status(e.status ?? 500).json({
        success: false,
        error: { code: e.code ?? "INTERNAL_SERVER_ERROR", message: e.message },
      });
    }
  }
);

// ─── PATCH /bookings/:id/reject ────────────────────────────────────────────────

router.patch(
  "/bookings/:id/reject",
  authMiddleware,
  requireRole("SERVICE_PROVIDER"),
  validate(rejectBookingSchema),
  async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof rejectBookingSchema>;

    try {
      const booking = await bookingService.rejectBooking(
        req.params["id"]!,
        req.user!.id,
        body.reason
      );
      res.json({ success: true, data: booking });
    } catch (err) {
      const e = err as { code?: string; status?: number; message: string };
      res.status(e.status ?? 500).json({
        success: false,
        error: { code: e.code ?? "INTERNAL_SERVER_ERROR", message: e.message },
      });
    }
  }
);

// ─── GET /provider/bookings ────────────────────────────────────────────────────

router.get(
  "/provider/bookings",
  authMiddleware,
  requireRole("SERVICE_PROVIDER"),
  async (req: Request, res: Response) => {
    const provider = await prisma.serviceProvider.findUnique({
      where: { userId: req.user!.id },
    });

    if (!provider) {
      res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Provider profile not found." },
      });
      return;
    }

    const bookings = await prisma.booking.findMany({
      where: {
        listing: { providerId: provider.id },
      },
      include: {
        listing: { select: { id: true, name: true, category: true } },
        tourist: {
          select: {
            id: true,
            name: true,
            user: { select: { email: true } },
          },
        },
        payment: {
          select: {
            txRef: true,
            amount: true,
            currency: true,
            status: true,
            provider: true,
            paidAt: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json({ success: true, data: bookings });
  }
);

export default router;
