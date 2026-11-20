/**
 * Tourist profile routes.
 *
 * GET  /api/v1/tourist/profile
 * PUT  /api/v1/tourist/profile
 * GET  /api/v1/tourist/bookings
 * GET  /api/v1/tourist/itineraries
 * GET  /api/v1/tourist/saved-destinations
 * POST /api/v1/tourist/saved-destinations/:id
 *
 * All routes are protected: authMiddleware + requireRole(TOURIST)
 */

import { Router, Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { authMiddleware } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/rbac.middleware";
import { validate } from "../middleware/validate.middleware";

const router = Router();

router.use(authMiddleware);
router.use(requireRole("TOURIST"));

// ─── Helper ────────────────────────────────────────────────────────────────────

async function getTouristByUserId(userId: string) {
  return prisma.tourist.findUnique({ where: { userId } });
}

// ─── GET /profile ──────────────────────────────────────────────────────────────

router.get("/profile", async (req: Request, res: Response) => {
  const tourist = await prisma.tourist.findUnique({
    where: { userId: req.user!.id },
    include: {
      user: { select: { email: true, isActive: true } },
      bookings: {
        include: { listing: { select: { id: true, name: true, category: true } } },
        orderBy: { createdAt: "desc" },
      },
      savedDestinations: {
        include: { destination: true },
        orderBy: { savedAt: "desc" },
      },
      itineraries: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!tourist) {
    res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "Tourist profile not found." },
    });
    return;
  }

  res.json({ success: true, data: tourist });
});

// ─── PUT /profile ──────────────────────────────────────────────────────────────

const updateProfileSchema = z.object({
  name: z.string().min(1).optional(),
  age: z.number().int().min(0).max(120).nullable().optional(),
  preferredActivities: z.array(z.string()).optional(),
  budgetMin: z.number().nullable().optional(),
  budgetMax: z.number().nullable().optional(),
  preferredDateFrom: z.string().datetime().nullable().optional(),
  preferredDateTo: z.string().datetime().nullable().optional(),
  preferredDestinations: z.array(z.string()).optional(),
});

router.put(
  "/profile",
  validate(updateProfileSchema),
  async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof updateProfileSchema>;

    const tourist = await getTouristByUserId(req.user!.id);
    if (!tourist) {
      res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Tourist profile not found." },
      });
      return;
    }

    const updated = await prisma.tourist.update({
      where: { userId: req.user!.id },
      data: {
        ...(body.name !== undefined && { name: body.name }),
        ...(body.age !== undefined && { age: body.age }),
        ...(body.preferredActivities !== undefined && {
          preferredActivities: body.preferredActivities,
        }),
        ...(body.budgetMin !== undefined && { budgetMin: body.budgetMin }),
        ...(body.budgetMax !== undefined && { budgetMax: body.budgetMax }),
        ...(body.preferredDateFrom !== undefined && {
          preferredDateFrom: body.preferredDateFrom
            ? new Date(body.preferredDateFrom)
            : null,
        }),
        ...(body.preferredDateTo !== undefined && {
          preferredDateTo: body.preferredDateTo
            ? new Date(body.preferredDateTo)
            : null,
        }),
        ...(body.preferredDestinations !== undefined && {
          preferredDestinations: body.preferredDestinations,
        }),
      },
    });

    res.json({ success: true, data: updated });
  }
);

// ─── GET /bookings ─────────────────────────────────────────────────────────────

router.get("/bookings", async (req: Request, res: Response) => {
  const tourist = await getTouristByUserId(req.user!.id);
  if (!tourist) {
    res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "Tourist profile not found." },
    });
    return;
  }

  const bookings = await prisma.booking.findMany({
    where: { touristId: tourist.id },
    include: {
      listing: {
        select: {
          id: true,
          name: true,
          category: true,
          price: true,
          images: true,
          provider: {
            select: {
              businessName: true,
              contactEmail: true,
              contactPhone: true,
            },
          },
        },
      },
      review: { select: { id: true, rating: true, sentiment: true } },
      payment: {
        select: {
          id: true,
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
});

// ─── GET /itineraries ──────────────────────────────────────────────────────────

router.get("/itineraries", async (req: Request, res: Response) => {
  const tourist = await getTouristByUserId(req.user!.id);
  if (!tourist) {
    res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "Tourist profile not found." },
    });
    return;
  }

  const itineraries = await prisma.itinerary.findMany({
    where: { touristId: tourist.id },
    orderBy: { createdAt: "desc" },
  });

  res.json({ success: true, data: itineraries });
});

// ─── GET /saved-destinations ───────────────────────────────────────────────────

router.get("/saved-destinations", async (req: Request, res: Response) => {
  const tourist = await getTouristByUserId(req.user!.id);
  if (!tourist) {
    res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "Tourist profile not found." },
    });
    return;
  }

  const saved = await prisma.savedDestination.findMany({
    where: { touristId: tourist.id },
    include: { destination: true },
    orderBy: { savedAt: "desc" },
  });

  res.json({ success: true, data: saved });
});

// ─── POST /saved-destinations/:id ─────────────────────────────────────────────

router.post("/saved-destinations/:id", async (req: Request, res: Response) => {
  const tourist = await getTouristByUserId(req.user!.id);
  if (!tourist) {
    res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "Tourist profile not found." },
    });
    return;
  }

  const destinationId = req.params["id"]!;
  const destination = await prisma.destination.findUnique({
    where: { id: destinationId },
  });

  if (!destination) {
    res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "Destination not found." },
    });
    return;
  }

  const saved = await prisma.savedDestination.upsert({
    where: {
      touristId_destinationId: {
        touristId: tourist.id,
        destinationId,
      },
    },
    update: {},
    create: {
      touristId: tourist.id,
      destinationId,
    },
    include: { destination: true },
  });

  res.json({ success: true, data: saved });
});

export default router;
