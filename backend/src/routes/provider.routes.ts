/**
 * Service provider routes.
 *
 * GET  /api/v1/provider/profile
 * POST /api/v1/provider/listings
 * PUT  /api/v1/provider/listings/:id
 * GET  /api/v1/provider/listings
 * GET  /api/v1/provider/dashboard
 *
 * All routes: requireRole(SERVICE_PROVIDER)
 */

import { Router, Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { authMiddleware } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/rbac.middleware";
import { validate } from "../middleware/validate.middleware";

const router = Router();

router.use(authMiddleware);
router.use(requireRole("SERVICE_PROVIDER"));

// ─── Helper ────────────────────────────────────────────────────────────────────

async function getProviderByUserId(userId: string) {
  return prisma.serviceProvider.findUnique({ where: { userId } });
}

// ─── GET /profile ──────────────────────────────────────────────────────────────

router.get("/profile", async (req: Request, res: Response) => {
  const provider = await prisma.serviceProvider.findUnique({
    where: { userId: req.user!.id },
    include: {
      user: { select: { email: true, isActive: true } },
      listings: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!provider) {
    res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "Provider profile not found." },
    });
    return;
  }

  res.json({ success: true, data: provider });
});

// ─── POST /listings ────────────────────────────────────────────────────────────

const availabilitySlotSchema = z.object({
  date: z.string(),
  capacity: z.number().int().min(1),
  booked: z.number().int().min(0).default(0),
});

const guideInfoSchema = z.object({
  name: z.string(),
  experience: z.string(),
  languages: z.array(z.string()),
  contact: z.string(),
});

const createListingSchema = z.object({
  name: z.string().min(1),
  description: z.string().min(1),
  category: z.enum(["ACCOMMODATION", "TOUR_PACKAGE", "TRANSPORTATION"]),
  price: z.number().min(0),
  destinationId: z.string().uuid().optional(),
  availableDates: z.array(availabilitySlotSchema).default([]),
  amenities: z.array(z.string()).default([]),
  images: z.array(z.string()).default([]),
  guideInfo: guideInfoSchema.optional(),
});

router.post(
  "/listings",
  validate(createListingSchema),
  async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof createListingSchema>;

    const provider = await getProviderByUserId(req.user!.id);
    if (!provider) {
      res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Provider profile not found." },
      });
      return;
    }

    if (provider.status !== "VERIFIED") {
      res.status(403).json({
        success: false,
        error: {
          code: "FORBIDDEN",
          message: "Only verified providers can create listings.",
        },
      });
      return;
    }

    if (body.category === "TOUR_PACKAGE" && !body.guideInfo) {
      res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "guideInfo is required for TOUR_PACKAGE listings.",
        },
      });
      return;
    }

    const listing = await prisma.serviceListing.create({
      data: {
        providerId: provider.id,
        name: body.name,
        description: body.description,
        category: body.category,
        price: body.price,
        destinationId: body.destinationId,
        availableDates: body.availableDates,
        amenities: body.amenities,
        images: body.images,
        guideInfo: body.guideInfo ?? undefined,
        status: "PENDING",
      },
    });

    res.status(201).json({ success: true, data: listing });
  }
);

// ─── PUT /listings/:id ─────────────────────────────────────────────────────────

const updateListingSchema = createListingSchema.partial();

router.put(
  "/listings/:id",
  validate(updateListingSchema),
  async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof updateListingSchema>;

    const provider = await getProviderByUserId(req.user!.id);
    if (!provider) {
      res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Provider profile not found." },
      });
      return;
    }

    const listing = await prisma.serviceListing.findUnique({
      where: { id: req.params["id"] },
    });

    if (!listing || listing.providerId !== provider.id) {
      res.status(404).json({
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "Listing not found or does not belong to you.",
        },
      });
      return;
    }

    const updated = await prisma.serviceListing.update({
      where: { id: req.params["id"] },
      data: {
        ...(body.name && { name: body.name }),
        ...(body.description && { description: body.description }),
        ...(body.category && { category: body.category }),
        ...(body.price !== undefined && { price: body.price }),
        ...(body.destinationId !== undefined && { destinationId: body.destinationId }),
        ...(body.availableDates !== undefined && { availableDates: body.availableDates }),
        ...(body.amenities !== undefined && { amenities: body.amenities }),
        ...(body.images !== undefined && { images: body.images }),
        ...(body.guideInfo !== undefined && { guideInfo: body.guideInfo }),
        status: "PENDING", // reset to pending on update
      },
    });

    res.json({ success: true, data: updated });
  }
);

// ─── GET /listings ─────────────────────────────────────────────────────────────

router.get("/listings", async (req: Request, res: Response) => {
  const provider = await getProviderByUserId(req.user!.id);
  if (!provider) {
    res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "Provider profile not found." },
    });
    return;
  }

  const listings = await prisma.serviceListing.findMany({
    where: { providerId: provider.id },
    orderBy: { createdAt: "desc" },
  });

  res.json({ success: true, data: listings });
});

// ─── GET /dashboard ────────────────────────────────────────────────────────────

router.get("/dashboard", async (req: Request, res: Response) => {
  const provider = await getProviderByUserId(req.user!.id);
  if (!provider) {
    res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "Provider profile not found." },
    });
    return;
  }

  const listings = await prisma.serviceListing.findMany({
    where: { providerId: provider.id },
    include: {
      bookings: true,
      reviews: { where: { isVisible: true }, select: { rating: true } },
    },
  });

  const currentYear = new Date().getFullYear();
  // Monthly booking trend: 12 months
  const monthlyTrend = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, count: 0 }));

  const listingStats = listings.map((listing) => {
    const allBookings = listing.bookings;
    const totalBookings = allBookings.length;
    const confirmedBookings = allBookings.filter((b) => b.status === "CONFIRMED").length;
    const cancelledBookings = allBookings.filter((b) => b.status === "CANCELLED").length;

    const ratings = listing.reviews.map((r) => r.rating);
    const avgRating =
      ratings.length > 0
        ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 100) / 100
        : 0;

    // Accumulate monthly trend
    allBookings.forEach((b) => {
      const year = new Date(b.createdAt).getFullYear();
      if (year === currentYear) {
        const month = new Date(b.createdAt).getMonth(); // 0-indexed
        monthlyTrend[month]!.count += 1;
      }
    });

    return {
      listingId: listing.id,
      listingName: listing.name,
      category: listing.category,
      status: listing.status,
      totalBookings,
      confirmedBookings,
      cancelledBookings,
      averageRating: avgRating,
      reviewCount: ratings.length,
    };
  });

  const totalReviews = listings.flatMap((l) => l.reviews);
  const overallAvgRating =
    totalReviews.length > 0
      ? Math.round(
          (totalReviews.reduce((a, b) => a + b.rating, 0) / totalReviews.length) * 100
        ) / 100
      : 0;

  res.json({
    success: true,
    data: {
      provider: {
        id: provider.id,
        businessName: provider.businessName,
        status: provider.status,
      },
      listings: listingStats,
      overallAverageRating: overallAvgRating,
      monthlyBookingTrend: monthlyTrend,
    },
  });
});

export default router;

// ─── Guides routes (mounted at /provider/guides in app.ts) ────────────────────

export const providerGuidesRouter = Router();
providerGuidesRouter.use(authMiddleware);
providerGuidesRouter.use(requireRole("SERVICE_PROVIDER"));

async function getProviderForGuides(userId: string) {
  return prisma.serviceProvider.findUnique({ where: { userId } });
}

const guideSchema = z.object({
  name: z.string().min(1),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  languages: z.array(z.string()).min(1),
  experience: z.string().min(1),
  specialties: z.array(z.string()).default([]),
  bio: z.string().optional(),
  photoUrl: z.string().optional(),
  isAvailable: z.boolean().default(true),
});

providerGuidesRouter.get("/", async (req: Request, res: Response) => {
  const provider = await getProviderForGuides(req.user!.id);
  if (!provider) { res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Provider not found." } }); return; }
  const guides = await prisma.tourGuide.findMany({ where: { providerId: provider.id }, orderBy: { name: "asc" } });
  res.json({ success: true, data: guides });
});

providerGuidesRouter.post("/", validate(guideSchema), async (req: Request, res: Response) => {
  const body = req.body as z.infer<typeof guideSchema>;
  const provider = await getProviderForGuides(req.user!.id);
  if (!provider || provider.status !== "VERIFIED") {
    res.status(403).json({ success: false, error: { code: "FORBIDDEN", message: "Only verified providers can manage guides." } });
    return;
  }
  const guide = await prisma.tourGuide.create({ data: { ...body, providerId: provider.id } });
  res.status(201).json({ success: true, data: guide });
});

providerGuidesRouter.put("/:id", validate(guideSchema.partial()), async (req: Request, res: Response) => {
  const provider = await getProviderForGuides(req.user!.id);
  if (!provider) { res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Provider not found." } }); return; }
  const guide = await prisma.tourGuide.findUnique({ where: { id: req.params["id"] } });
  if (!guide || guide.providerId !== provider.id) {
    res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Guide not found." } }); return;
  }
  const updated = await prisma.tourGuide.update({ where: { id: guide.id }, data: req.body });
  res.json({ success: true, data: updated });
});

providerGuidesRouter.delete("/:id", async (req: Request, res: Response) => {
  const provider = await getProviderForGuides(req.user!.id);
  if (!provider) { res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Provider not found." } }); return; }
  const guide = await prisma.tourGuide.findUnique({ where: { id: req.params["id"] } });
  if (!guide || guide.providerId !== provider.id) {
    res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Guide not found." } }); return;
  }
  await prisma.tourGuide.delete({ where: { id: guide.id } });
  res.json({ success: true, data: { message: "Guide removed." } });
});
