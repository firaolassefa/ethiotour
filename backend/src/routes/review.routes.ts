/**
 * Review routes.
 *
 * POST /api/v1/reviews               — tourist only
 * GET  /api/v1/reviews/listing/:id   — public
 */

import { Router, Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { authMiddleware } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/rbac.middleware";
import { validate } from "../middleware/validate.middleware";
import { classifySentiment } from "../services/ai/sentiment.service";

const router = Router();

// ─── POST /reviews ─────────────────────────────────────────────────────────────

const createReviewSchema = z.object({
  bookingId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  text: z.string().min(1).max(2000),
});

router.post(
  "/",
  authMiddleware,
  requireRole("TOURIST"),
  validate(createReviewSchema),
  async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof createReviewSchema>;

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

    // Verify booking is CONFIRMED and belongs to this tourist
    const booking = await prisma.booking.findUnique({
      where: { id: body.bookingId },
      include: { listing: true },
    });

    if (!booking) {
      res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Booking not found." },
      });
      return;
    }

    if (booking.touristId !== tourist.id) {
      res.status(403).json({
        success: false,
        error: { code: "FORBIDDEN", message: "This booking does not belong to you." },
      });
      return;
    }

    if (booking.status !== "CONFIRMED") {
      res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "You can only review confirmed bookings.",
        },
      });
      return;
    }

    // Check for duplicate review
    const existing = await prisma.review.findUnique({
      where: { bookingId: body.bookingId },
    });

    if (existing) {
      res.status(409).json({
        success: false,
        error: {
          code: "DUPLICATE_REVIEW",
          message: "You have already reviewed this booking.",
        },
      });
      return;
    }

    // Classify sentiment
    const sentiment = await classifySentiment(body.text);

    // Determine if the listing is tied to a destination
    const listingId = booking.listingId;
    const destinationId = booking.listing.destinationId ?? undefined;

    const review = await prisma.review.create({
      data: {
        touristId: tourist.id,
        bookingId: body.bookingId,
        listingId,
        destinationId,
        rating: body.rating,
        text: body.text,
        sentiment,
        isVisible: true,
      },
      include: {
        tourist: { select: { name: true } },
      },
    });

    res.status(201).json({ success: true, data: review });
  }
);

// ─── GET /reviews/listing/:id ──────────────────────────────────────────────────

router.get("/listing/:id", async (req: Request, res: Response) => {
  const listingId = req.params["id"]!;

  const listing = await prisma.serviceListing.findUnique({
    where: { id: listingId },
    select: { id: true },
  });

  if (!listing) {
    res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "Listing not found." },
    });
    return;
  }

  const reviews = await prisma.review.findMany({
    where: { listingId, isVisible: true },
    include: { tourist: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });

  const agg = await prisma.review.aggregate({
    where: { listingId, isVisible: true },
    _avg: { rating: true },
    _count: { rating: true },
  });

  res.json({
    success: true,
    data: {
      reviews,
      averageRating:
        agg._avg.rating !== null ? Math.round(agg._avg.rating * 100) / 100 : 0,
      reviewCount: agg._count.rating,
    },
  });
});

export default router;
