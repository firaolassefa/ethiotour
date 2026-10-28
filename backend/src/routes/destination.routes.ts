/**
 * Destination routes (public).
 *
 * GET /api/v1/destinations?q&category&region
 * GET /api/v1/destinations/:id
 * GET /api/v1/destinations/:id/reviews
 * GET /api/v1/destinations/:id/weather
 */

import { Router, Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { fetchWeather } from "../services/weather.service";

const router = Router();

// ─── GET / (search) ────────────────────────────────────────────────────────────

router.get("/", async (req: Request, res: Response) => {
  const { q, category, region } = req.query as Record<string, string | undefined>;

  const destinations = await prisma.destination.findMany({
    where: {
      isActive: true,
      ...(q && {
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { description: { contains: q, mode: "insensitive" } },
        ],
      }),
      ...(category && { category: { equals: category, mode: "insensitive" } }),
      ...(region && { region: { equals: region, mode: "insensitive" } }),
    },
    orderBy: { name: "asc" },
  });

  // Attach computed average ratings
  const withRatings = await Promise.all(
    destinations.map(async (dest) => {
      const agg = await prisma.review.aggregate({
        where: { destinationId: dest.id, isVisible: true },
        _avg: { rating: true },
        _count: { rating: true },
      });

      return {
        ...dest,
        averageRating:
          agg._avg.rating !== null
            ? Math.round(agg._avg.rating * 100) / 100
            : 0,
        reviewCount: agg._count.rating,
      };
    })
  );

  res.json({ success: true, data: withRatings });
});

// ─── GET /:id ──────────────────────────────────────────────────────────────────

router.get("/:id", async (req: Request, res: Response) => {
  const destination = await prisma.destination.findUnique({
    where: { id: req.params["id"] },
  });

  if (!destination || !destination.isActive) {
    res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "Destination not found." },
    });
    return;
  }

  const agg = await prisma.review.aggregate({
    where: { destinationId: destination.id, isVisible: true },
    _avg: { rating: true },
    _count: { rating: true },
  });

  res.json({
    success: true,
    data: {
      ...destination,
      averageRating:
        agg._avg.rating !== null ? Math.round(agg._avg.rating * 100) / 100 : 0,
      reviewCount: agg._count.rating,
    },
  });
});

// ─── GET /:id/reviews ──────────────────────────────────────────────────────────

router.get("/:id/reviews", async (req: Request, res: Response) => {
  const destination = await prisma.destination.findUnique({
    where: { id: req.params["id"] },
    select: { id: true, isActive: true },
  });

  if (!destination || !destination.isActive) {
    res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "Destination not found." },
    });
    return;
  }

  const reviews = await prisma.review.findMany({
    where: { destinationId: destination.id, isVisible: true },
    include: {
      tourist: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  res.json({ success: true, data: reviews });
});

// ─── GET /:id/weather ──────────────────────────────────────────────────────────

router.get("/:id/weather", async (req: Request, res: Response) => {
  const destination = await prisma.destination.findUnique({
    where: { id: req.params["id"] },
    select: { id: true, isActive: true, latitude: true, longitude: true, name: true },
  });

  if (!destination || !destination.isActive) {
    res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "Destination not found." },
    });
    return;
  }

  try {
    const weather = await fetchWeather(destination.latitude, destination.longitude);
    res.json({ success: true, data: weather });
  } catch (err) {
    console.error("[weather] Failed to fetch weather:", err);
    res.status(503).json({
      success: false,
      error: {
        code: "WEATHER_UNAVAILABLE",
        message: "Weather data is temporarily unavailable.",
      },
    });
  }
});

// ─── GET /:id/listings — public: hotels, tours, transport at this destination ──

router.get("/:id/listings", async (req: Request, res: Response) => {
  const { category } = req.query as { category?: string };

  const destination = await prisma.destination.findUnique({
    where: { id: req.params["id"] },
    select: { id: true, isActive: true },
  });

  if (!destination || !destination.isActive) {
    res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "Destination not found." },
    });
    return;
  }

  const listings = await prisma.serviceListing.findMany({
    where: {
      destinationId: destination.id,
      status: "ACTIVE",
      ...(category && { category: category as "ACCOMMODATION" | "TOUR_PACKAGE" | "TRANSPORTATION" }),
    },
    include: {
      provider: { select: { businessName: true, contactPhone: true, contactEmail: true } },
      reviews: {
        where: { isVisible: true },
        select: { rating: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const withRatings = listings.map((l) => ({
    ...l,
    averageRating:
      l.reviews.length > 0
        ? Math.round((l.reviews.reduce((s, r) => s + r.rating, 0) / l.reviews.length) * 10) / 10
        : 0,
    reviewCount: l.reviews.length,
    reviews: undefined, // strip raw reviews from response
  }));

  res.json({ success: true, data: withRatings });
});

// ─── GET /:id/guides — public: available guides at this destination ─────────────

router.get("/:id/guides", async (req: Request, res: Response) => {
  const destination = await prisma.destination.findUnique({
    where: { id: req.params["id"] },
    select: { id: true, isActive: true },
  });

  if (!destination || !destination.isActive) {
    res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "Destination not found." },
    });
    return;
  }

  // Find tour guides whose provider has ACTIVE TOUR_PACKAGE listings at this destination
  const tourListings = await prisma.serviceListing.findMany({
    where: { destinationId: destination.id, category: "TOUR_PACKAGE", status: "ACTIVE" },
    select: { id: true, providerId: true, name: true, price: true, guideInfo: true, availableDates: true },
  });

  const providerIds = [...new Set(tourListings.map((l) => l.providerId))];

  const guides = await prisma.tourGuide.findMany({
    where: { providerId: { in: providerIds }, isAvailable: true },
    include: { provider: { select: { businessName: true } } },
  });

  // Attach associated tour package listings to each guide
  const guidesWithListings = guides.map((g) => ({
    ...g,
    tourListings: tourListings.filter((l) => l.providerId === g.providerId),
  }));

  res.json({ success: true, data: guidesWithListings });
});

export default router;
