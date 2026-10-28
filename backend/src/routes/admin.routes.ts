/**
 * Admin routes.
 *
 * All routes require requireRole(ADMIN).
 *
 * Tourist management:
 *   GET    /api/v1/admin/tourists
 *   PATCH  /api/v1/admin/tourists/:id/deactivate
 *   DELETE /api/v1/admin/tourists/:id
 *
 * Destination management:
 *   POST   /api/v1/admin/destinations
 *   PUT    /api/v1/admin/destinations/:id
 *   DELETE /api/v1/admin/destinations/:id (soft delete)
 *
 * Provider verification:
 *   GET    /api/v1/admin/providers
 *   PATCH  /api/v1/admin/providers/:id/verify
 *   PATCH  /api/v1/admin/providers/:id/reject
 *
 * Listing moderation:
 *   GET    /api/v1/admin/listings/pending
 *   PATCH  /api/v1/admin/listings/:id/approve
 *   PATCH  /api/v1/admin/listings/:id/reject
 *
 * Review moderation:
 *   DELETE /api/v1/admin/reviews/:id
 *
 * Stats & activity:
 *   GET    /api/v1/admin/stats
 *   GET    /api/v1/admin/activity-log
 *   GET    /api/v1/admin/bookings
 */

import { Router, Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { authMiddleware } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/rbac.middleware";
import { validate } from "../middleware/validate.middleware";
import * as notificationService from "../services/notification.service";

const router = Router();

router.use(authMiddleware);
router.use(requireRole("ADMIN"));

// ══════════════════════════════════════════════════════════════════════════════
// TOURIST MANAGEMENT
// ══════════════════════════════════════════════════════════════════════════════

router.get("/tourists", async (_req: Request, res: Response) => {
  const tourists = await prisma.tourist.findMany({
    include: {
      user: { select: { id: true, email: true, isActive: true, createdAt: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  res.json({ success: true, data: tourists });
});

router.patch("/tourists/:id/deactivate", async (req: Request, res: Response) => {
  const tourist = await prisma.tourist.findUnique({ where: { id: req.params["id"] } });
  if (!tourist) {
    res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "Tourist not found." },
    });
    return;
  }

  await prisma.user.update({
    where: { id: tourist.userId },
    data: { isActive: false },
  });

  await notificationService.send(
    tourist.userId,
    "ACCOUNT_DEACTIVATED",
    "Your account has been deactivated by an administrator."
  );

  res.json({ success: true, data: { message: "Tourist account deactivated." } });
});

router.delete("/tourists/:id", async (req: Request, res: Response) => {
  const tourist = await prisma.tourist.findUnique({ where: { id: req.params["id"] } });
  if (!tourist) {
    res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "Tourist not found." },
    });
    return;
  }

  await prisma.user.delete({ where: { id: tourist.userId } });
  res.json({ success: true, data: { message: "Tourist deleted." } });
});

// ══════════════════════════════════════════════════════════════════════════════
// DESTINATION MANAGEMENT
// ══════════════════════════════════════════════════════════════════════════════

const destinationSchema = z.object({
  name: z.string().min(1),
  description: z.string().min(1),
  category: z.string().min(1),
  region: z.string().min(1),
  latitude: z.number(),
  longitude: z.number(),
  images: z.array(z.string()).default([]),
  activities: z.array(z.string()).default([]),
  emergencyContacts: z.array(
    z.object({ name: z.string(), phone: z.string() })
  ).default([]),
  isActive: z.boolean().default(true),
});

router.post(
  "/destinations",
  validate(destinationSchema),
  async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof destinationSchema>;
    const destination = await prisma.destination.create({ data: body });
    res.status(201).json({ success: true, data: destination });
  }
);

router.put(
  "/destinations/:id",
  validate(destinationSchema.partial()),
  async (req: Request, res: Response) => {
    const existing = await prisma.destination.findUnique({
      where: { id: req.params["id"] },
    });
    if (!existing) {
      res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Destination not found." },
      });
      return;
    }

    const updated = await prisma.destination.update({
      where: { id: req.params["id"] },
      data: req.body,
    });
    res.json({ success: true, data: updated });
  }
);

router.delete("/destinations/:id", async (req: Request, res: Response) => {
  const existing = await prisma.destination.findUnique({
    where: { id: req.params["id"] },
  });
  if (!existing) {
    res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "Destination not found." },
    });
    return;
  }

  // Soft delete
  await prisma.destination.update({
    where: { id: req.params["id"] },
    data: { isActive: false },
  });

  res.json({ success: true, data: { message: "Destination deactivated." } });
});

// ══════════════════════════════════════════════════════════════════════════════
// PROVIDER VERIFICATION
// ══════════════════════════════════════════════════════════════════════════════

router.get("/providers", async (_req: Request, res: Response) => {
  const providers = await prisma.serviceProvider.findMany({
    include: {
      user: { select: { id: true, email: true, isActive: true, createdAt: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  res.json({ success: true, data: providers });
});

router.patch("/providers/:id/verify", async (req: Request, res: Response) => {
  const provider = await prisma.serviceProvider.findUnique({
    where: { id: req.params["id"] },
  });
  if (!provider) {
    res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "Provider not found." },
    });
    return;
  }

  await prisma.serviceProvider.update({
    where: { id: req.params["id"] },
    data: { status: "VERIFIED" },
  });

  await notificationService.send(
    provider.userId,
    "PROVIDER_VERIFIED",
    "Congratulations! Your service provider account has been verified."
  );

  res.json({ success: true, data: { message: "Provider verified." } });
});

const rejectProviderSchema = z.object({ reason: z.string().min(1) });

router.patch(
  "/providers/:id/reject",
  validate(rejectProviderSchema),
  async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof rejectProviderSchema>;

    const provider = await prisma.serviceProvider.findUnique({
      where: { id: req.params["id"] },
    });
    if (!provider) {
      res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Provider not found." },
      });
      return;
    }

    await prisma.serviceProvider.update({
      where: { id: req.params["id"] },
      data: { status: "REJECTED" },
    });

    await notificationService.send(
      provider.userId,
      "PROVIDER_REJECTED",
      `Your service provider application was rejected: ${body.reason}`
    );

    res.json({ success: true, data: { message: "Provider rejected." } });
  }
);

// ══════════════════════════════════════════════════════════════════════════════
// LISTING MODERATION
// ══════════════════════════════════════════════════════════════════════════════

router.get("/listings/pending", async (_req: Request, res: Response) => {
  const listings = await prisma.serviceListing.findMany({
    where: { status: "PENDING" },
    include: {
      provider: { select: { businessName: true, status: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  res.json({ success: true, data: listings });
});

// GET /admin/listings — all listings across all statuses
router.get("/listings", async (req: Request, res: Response) => {
  const { status, category } = req.query as Record<string, string | undefined>;
  const listings = await prisma.serviceListing.findMany({
    where: {
      ...(status && { status: status as "PENDING" | "ACTIVE" | "REJECTED" }),
      ...(category && { category: category as "ACCOMMODATION" | "TOUR_PACKAGE" | "TRANSPORTATION" }),
    },
    include: {
      provider: { select: { businessName: true, status: true } },
      _count: { select: { bookings: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  // Attach destination names
  const destIds = [...new Set(listings.map((l) => l.destinationId).filter(Boolean))] as string[];
  const destinations = destIds.length > 0
    ? await prisma.destination.findMany({ where: { id: { in: destIds } }, select: { id: true, name: true, region: true } })
    : [];
  const destMap = new Map(destinations.map((d) => [d.id, d]));

  const withDest = listings.map((l) => ({
    ...l,
    destination: l.destinationId ? (destMap.get(l.destinationId) ?? null) : null,
  }));

  res.json({ success: true, data: withDest });
});

// GET /admin/reviews — all reviews
router.get("/reviews", async (_req: Request, res: Response) => {
  const reviews = await prisma.review.findMany({
    include: {
      tourist: { select: { name: true } },
      listing: { select: { name: true } },
      destination: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  res.json({ success: true, data: reviews });
});

router.patch("/listings/:id/approve", async (req: Request, res: Response) => {
  const listing = await prisma.serviceListing.findUnique({
    where: { id: req.params["id"] },
    include: { provider: true },
  });
  if (!listing) {
    res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "Listing not found." },
    });
    return;
  }

  await prisma.serviceListing.update({
    where: { id: req.params["id"] },
    data: { status: "ACTIVE", rejectionReason: null },
  });

  await notificationService.send(
    listing.provider.userId,
    "LISTING_APPROVED",
    `Your listing "${listing.name}" has been approved and is now active.`,
    { listingId: listing.id }
  );

  res.json({ success: true, data: { message: "Listing approved." } });
});

const rejectListingSchema = z.object({ reason: z.string().min(1) });

router.patch(
  "/listings/:id/reject",
  validate(rejectListingSchema),
  async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof rejectListingSchema>;

    const listing = await prisma.serviceListing.findUnique({
      where: { id: req.params["id"] },
      include: { provider: true },
    });
    if (!listing) {
      res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Listing not found." },
      });
      return;
    }

    await prisma.serviceListing.update({
      where: { id: req.params["id"] },
      data: { status: "REJECTED", rejectionReason: body.reason },
    });

    await notificationService.send(
      listing.provider.userId,
      "LISTING_REJECTED",
      `Your listing "${listing.name}" was rejected: ${body.reason}`,
      { listingId: listing.id, reason: body.reason }
    );

    res.json({ success: true, data: { message: "Listing rejected." } });
  }
);

// ══════════════════════════════════════════════════════════════════════════════
// REVIEW MODERATION
// ══════════════════════════════════════════════════════════════════════════════

router.delete("/reviews/:id", async (req: Request, res: Response) => {
  const review = await prisma.review.findUnique({
    where: { id: req.params["id"] },
    include: { tourist: true },
  });
  if (!review) {
    res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "Review not found." },
    });
    return;
  }

  await prisma.review.update({
    where: { id: req.params["id"] },
    data: { isVisible: false },
  });

  await notificationService.send(
    review.tourist.userId,
    "REVIEW_REMOVED",
    "One of your reviews has been removed by an administrator.",
    { reviewId: review.id }
  );

  res.json({ success: true, data: { message: "Review removed." } });
});

// ══════════════════════════════════════════════════════════════════════════════
// STATS & ACTIVITY
// ══════════════════════════════════════════════════════════════════════════════

router.get("/stats", async (_req: Request, res: Response) => {
  const [tourists, providers, listings, bookings] = await Promise.all([
    prisma.tourist.count(),
    prisma.serviceProvider.count(),
    prisma.serviceListing.groupBy({
      by: ["status"],
      _count: { status: true },
    }),
    prisma.booking.groupBy({
      by: ["status"],
      _count: { status: true },
    }),
  ]);

  const listingsByStatus: Record<string, number> = {};
  listings.forEach((l) => {
    listingsByStatus[l.status] = l._count.status;
  });

  const bookingsByStatus: Record<string, number> = {};
  bookings.forEach((b) => {
    bookingsByStatus[b.status] = b._count.status;
  });

  res.json({
    success: true,
    data: {
      totalTourists: tourists,
      totalProviders: providers,
      listings: listingsByStatus,
      bookings: bookingsByStatus,
    },
  });
});

router.get("/activity-log", async (_req: Request, res: Response) => {
  const activities = await prisma.notification.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  res.json({ success: true, data: activities });
});

router.get("/bookings", async (req: Request, res: Response) => {
  const { status, dateFrom, dateTo, touristId, providerId } =
    req.query as Record<string, string | undefined>;

  // Build filter
  type BookingStatusType = "PENDING" | "CONFIRMED" | "REJECTED" | "CANCELLED";
  const where: {
    status?: BookingStatusType;
    createdAt?: { gte?: Date; lte?: Date };
    touristId?: string;
    listing?: { providerId?: string };
  } = {};

  if (status) {
    where.status = status as BookingStatusType;
  }

  if (dateFrom || dateTo) {
    where.createdAt = {};
    if (dateFrom) where.createdAt.gte = new Date(dateFrom);
    if (dateTo) where.createdAt.lte = new Date(dateTo);
  }

  if (touristId) {
    // Resolve tourist profile id from user id or tourist id
    where.touristId = touristId;
  }

  if (providerId) {
    where.listing = { providerId };
  }

  const bookings = await prisma.booking.findMany({
    where,
    include: {
      tourist: { select: { name: true, user: { select: { email: true } } } },
      listing: {
        select: {
          name: true,
          category: true,
          provider: { select: { businessName: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  res.json({ success: true, data: bookings });
});

export default router;
