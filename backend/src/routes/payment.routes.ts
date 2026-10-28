/**
 * Payment routes (Chapa integration)
 *
 * POST /api/v1/payments/initialize   — tourist initiates payment for a booking
 * POST /api/v1/payments/webhook      — Chapa server-to-server callback
 * GET  /api/v1/payments/verify/:txRef — verify payment status
 * GET  /api/v1/payments/booking/:id  — get payment for a booking
 */

import { Router, Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { authMiddleware } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/rbac.middleware";
import { validate } from "../middleware/validate.middleware";
import * as paymentService from "../services/payment.service";

const router = Router();

const FRONTEND_URL = process.env["FRONTEND_URL"] ?? "http://localhost:3000";
const BACKEND_URL = process.env["BACKEND_URL"] ?? "http://localhost:4000";

// ── POST /payments/initialize ─────────────────────────────────────────────────

const initSchema = z.object({
  bookingId: z.string().uuid(),
});

router.post(
  "/initialize",
  authMiddleware,
  requireRole("TOURIST"),
  validate(initSchema),
  async (req: Request, res: Response) => {
    const { bookingId } = req.body as { bookingId: string };

    const tourist = await prisma.tourist.findUnique({
      where: { userId: req.user!.id },
      include: { user: true },
    });

    if (!tourist) {
      res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Tourist not found." } });
      return;
    }

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { listing: true },
    });

    if (!booking || booking.touristId !== tourist.id) {
      res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Booking not found." } });
      return;
    }

    // Check if already paid
    const existingPayment = await prisma.payment.findUnique({ where: { bookingId } });
    if (existingPayment?.status === "COMPLETED") {
      res.status(409).json({ success: false, error: { code: "ALREADY_PAID", message: "This booking has already been paid." } });
      return;
    }

    const nameParts = tourist.name.trim().split(" ");
    const firstName = nameParts[0] ?? tourist.name;
    const lastName = nameParts.slice(1).join(" ") || firstName;

    try {
      const { checkoutUrl, txRef } = await paymentService.initializePayment({
        bookingId,
        touristId: tourist.id,
        amount: booking.listing.price * booking.guestCount,
        email: tourist.user.email,
        firstName,
        lastName,
        returnUrl: `${FRONTEND_URL}/tourist/bookings?payment=success`,
        callbackUrl: `${BACKEND_URL}/api/v1/payments/webhook`,
      });

      res.json({ success: true, data: { checkoutUrl, txRef } });
    } catch (err) {
      const e = err as { code?: string; status?: number; message: string };
      res.status(e.status ?? 502).json({
        success: false,
        error: { code: e.code ?? "PAYMENT_ERROR", message: e.message },
      });
    }
  }
);

// ── POST /payments/webhook ────────────────────────────────────────────────────
// Chapa sends: { tx_ref, status }

router.post("/webhook", async (req: Request, res: Response) => {
  const { tx_ref } = req.body as { tx_ref?: string; status?: string };

  if (!tx_ref) {
    res.status(400).json({ success: false });
    return;
  }

  try {
    const result = await paymentService.verifyPayment(tx_ref);
    console.log(`[payment] Webhook processed: ${tx_ref} → ${result.status}`);
    res.json({ success: true, status: result.status });
  } catch (err) {
    console.error("[payment] Webhook error:", err);
    res.status(500).json({ success: false });
  }
});

// ── GET /payments/verify/:txRef ───────────────────────────────────────────────

router.get(
  "/verify/:txRef",
  authMiddleware,
  requireRole("TOURIST"),
  async (req: Request, res: Response) => {
    const { txRef } = req.params as { txRef: string };

    const payment = await prisma.payment.findUnique({ where: { txRef } });

    if (!payment) {
      res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Payment not found." } });
      return;
    }

    // If still pending, verify with Chapa
    if (payment.status === "PENDING") {
      try {
        const result = await paymentService.verifyPayment(txRef);
        const updated = await prisma.payment.findUnique({ where: { txRef } });
        res.json({ success: true, data: { ...updated, verifiedStatus: result.status } });
        return;
      } catch {
        // Return cached status
      }
    }

    res.json({ success: true, data: payment });
  }
);

// ── GET /payments/booking/:id ─────────────────────────────────────────────────

router.get(
  "/booking/:id",
  authMiddleware,
  async (req: Request, res: Response) => {
    const payment = await prisma.payment.findUnique({
      where: { bookingId: req.params["id"] },
    });

    res.json({ success: true, data: payment ?? null });
  }
);

export default router;
