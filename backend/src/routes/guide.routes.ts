/**
 * Tour Guide routes (under provider)
 *
 * POST   /api/v1/provider/guides           — add guide
 * GET    /api/v1/provider/guides           — list provider's guides
 * PUT    /api/v1/provider/guides/:id       — update guide
 * DELETE /api/v1/provider/guides/:id       — remove guide
 * GET    /api/v1/guides                    — public list of all guides
 * GET    /api/v1/guides/:id                — public guide detail
 */

import { Router, Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { authMiddleware } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/rbac.middleware";
import { validate } from "../middleware/validate.middleware";

const providerRouter = Router();
const publicRouter = Router();

// ── Zod schema ────────────────────────────────────────────────────────────────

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

// ── Provider routes (auth required) ──────────────────────────────────────────

providerRouter.use(authMiddleware);
providerRouter.use(requireRole("SERVICE_PROVIDER"));

async function getProvider(userId: string) {
  return prisma.serviceProvider.findUnique({ where: { userId } });
}

// POST /provider/guides
providerRouter.post(
  "/",
  validate(guideSchema),
  async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof guideSchema>;
    const provider = await getProvider(req.user!.id);
    if (!provider || provider.status !== "VERIFIED") {
      res.status(403).json({ success: false, error: { code: "FORBIDDEN", message: "Only verified providers can manage guides." } });
      return;
    }

    const guide = await prisma.tourGuide.create({
      data: { ...body, providerId: provider.id },
    });
    res.status(201).json({ success: true, data: guide });
  }
);

// GET /provider/guides
providerRouter.get("/", async (req: Request, res: Response) => {
  const provider = await getProvider(req.user!.id);
  if (!provider) { res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Provider not found." } }); return; }

  const guides = await prisma.tourGuide.findMany({
    where: { providerId: provider.id },
    orderBy: { createdAt: "desc" },
  });
  res.json({ success: true, data: guides });
});

// PUT /provider/guides/:id
providerRouter.put(
  "/:id",
  validate(guideSchema.partial()),
  async (req: Request, res: Response) => {
    const provider = await getProvider(req.user!.id);
    if (!provider) { res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Provider not found." } }); return; }

    const guide = await prisma.tourGuide.findUnique({ where: { id: req.params["id"] } });
    if (!guide || guide.providerId !== provider.id) {
      res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Guide not found." } });
      return;
    }

    const updated = await prisma.tourGuide.update({ where: { id: guide.id }, data: req.body });
    res.json({ success: true, data: updated });
  }
);

// DELETE /provider/guides/:id
providerRouter.delete("/:id", async (req: Request, res: Response) => {
  const provider = await getProvider(req.user!.id);
  if (!provider) { res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Provider not found." } }); return; }

  const guide = await prisma.tourGuide.findUnique({ where: { id: req.params["id"] } });
  if (!guide || guide.providerId !== provider.id) {
    res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Guide not found." } });
    return;
  }

  await prisma.tourGuide.delete({ where: { id: guide.id } });
  res.json({ success: true, data: { message: "Guide removed." } });
});

// ── Public routes ─────────────────────────────────────────────────────────────

// GET /guides
publicRouter.get("/", async (req: Request, res: Response) => {
  const { destinationId, specialty, language } = req.query as Record<string, string | undefined>;

  const guides = await prisma.tourGuide.findMany({
    where: {
      isAvailable: true,
      ...(specialty && { specialties: { has: specialty } }),
      ...(language && { languages: { has: language } }),
    },
    include: { provider: { select: { businessName: true, status: true } } },
    orderBy: { name: "asc" },
  });

  // Filter by destinationId via TOUR_PACKAGE listings if provided
  if (destinationId) {
    const tourListings = await prisma.serviceListing.findMany({
      where: { destinationId, category: "TOUR_PACKAGE", status: "ACTIVE" },
      select: { guideInfo: true, providerId: true },
    });
    const providerIds = new Set(tourListings.map((l) => l.providerId));
    const filtered = guides.filter((g) => providerIds.has(g.providerId));
    res.json({ success: true, data: filtered });
    return;
  }

  res.json({ success: true, data: guides });
});

// GET /guides/:id
publicRouter.get("/:id", async (req: Request, res: Response) => {
  const guide = await prisma.tourGuide.findUnique({
    where: { id: req.params["id"] },
    include: { provider: { select: { businessName: true, status: true } } },
  });
  if (!guide) {
    res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Guide not found." } });
    return;
  }
  res.json({ success: true, data: guide });
});

export { providerRouter as guideProviderRouter, publicRouter as guidePublicRouter };
