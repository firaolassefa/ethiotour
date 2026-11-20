/**
 * AI routes.
 *
 * All routes protected with authMiddleware.
 * Most require TOURIST role; language/translate accepts any authenticated user.
 *
 * POST /api/v1/ai/recommendations
 * POST /api/v1/ai/recommendations/:id/dismiss
 * POST /api/v1/ai/itinerary
 * PATCH /api/v1/ai/itinerary/:id
 * POST /api/v1/ai/itinerary/:id/save
 * GET  /api/v1/ai/itinerary/:id/export
 * POST /api/v1/ai/chat
 * GET  /api/v1/ai/chat/:sessionId
 * POST /api/v1/language/translate
 */

import { Router, Request, Response } from "express";
import axios from "axios";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { authMiddleware } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/rbac.middleware";
import { validate } from "../middleware/validate.middleware";
import { getRecommendations } from "../services/ai/recommendation.service";
import { createLocalItinerary } from "../services/ai/local-itinerary";
import {
  generateItinerary,
  modifyItinerary,
  saveItinerary,
} from "../services/ai/itinerary.service";
import { exportItinerary } from "../services/pdf.service";
import { chat } from "../services/ai/chatbot.service";
import { translate } from "../services/ai/language.service";

const router = Router();

// ─── Helper: get tourist ───────────────────────────────────────────────────────

async function getTourist(userId: string) {
  return prisma.tourist.findUnique({ where: { userId } });
}

// ─── POST /ai/recommendations ──────────────────────────────────────────────────

router.post(
  "/recommendations",
  authMiddleware,
  requireRole("TOURIST"),
  async (req: Request, res: Response) => {
    const tourist = await getTourist(req.user!.id);
    if (!tourist) {
      res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Tourist profile not found." },
      });
      return;
    }

    try {
      const recommendations = await getRecommendations(tourist.id);
      res.json({ success: true, data: recommendations });
    } catch (err) {
      const e = err as { code?: string; status?: number; message: string };
      res.status(e.status ?? 500).json({
        success: false,
        error: { code: e.code ?? "INTERNAL_SERVER_ERROR", message: e.message },
      });
    }
  },
);

// ─── POST /ai/recommendations/:id/dismiss ─────────────────────────────────────

router.post(
  "/recommendations/:id/dismiss",
  authMiddleware,
  requireRole("TOURIST"),
  async (req: Request, res: Response) => {
    const tourist = await getTourist(req.user!.id);
    if (!tourist) {
      res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Tourist profile not found." },
      });
      return;
    }

    // :id is the destinationId
    const destinationId = req.params["id"]!;

    await prisma.recommendationLog.updateMany({
      where: { touristId: tourist.id, destinationId },
      data: { dismissed: true },
    });

    res.json({ success: true, data: { message: "Recommendation dismissed." } });
  },
);

// ─── POST /ai/itinerary ────────────────────────────────────────────────────────

const generateItinerarySchema = z.object({
  destination: z.string().min(1),
  startDate: z.string(),
  durationDays: z.number().int().min(1).max(30),
  budget: z.number().min(1),
  interests: z.array(z.string()).default([]),
});

router.post(
  "/itinerary",
  authMiddleware,
  requireRole("TOURIST"),
  validate(generateItinerarySchema),
  async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof generateItinerarySchema>;

    try {
      const itinerary = await generateItinerary(body);
      res.json({ success: true, data: itinerary });
    } catch (err) {
      const errorType = err instanceof Error ? err.name : "UnknownError";
      console.error(
        `[planner] Generator failed (${errorType}); returning a local draft.`,
      );
      // The request has already passed authentication and input validation.
      // Keep planning usable even if the AI service or database is unavailable.
      res.json({ success: true, data: createLocalItinerary(body) });
    }
  },
);

// ─── PATCH /ai/itinerary/:id ───────────────────────────────────────────────────

const modifyItinerarySchema = z.object({
  dayIndex: z.number().int().min(0),
  instruction: z.string().min(1),
});

router.patch(
  "/itinerary/:id",
  authMiddleware,
  requireRole("TOURIST"),
  validate(modifyItinerarySchema),
  async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof modifyItinerarySchema>;

    try {
      const updated = await modifyItinerary(
        req.params["id"]!,
        body.dayIndex,
        body.instruction,
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      const e = err as { code?: string; status?: number; message: string };
      res.status(e.status ?? 500).json({
        success: false,
        error: { code: e.code ?? "INTERNAL_SERVER_ERROR", message: e.message },
      });
    }
  },
);

// ─── POST /ai/itinerary/:id/save ───────────────────────────────────────────────

const saveItinerarySchema = z.object({
  destination: z.string(),
  startDate: z.string(),
  durationDays: z.number().int().min(1),
  budget: z.number().min(0),
  days: z.array(
    z.object({
      day: z.number(),
      activities: z.array(z.string()),
      accommodation: z.string(),
      estimatedCost: z.number(),
      notes: z.string(),
    }),
  ),
  totalEstimatedCost: z.number(),
});

router.post(
  "/itinerary/:id/save",
  authMiddleware,
  requireRole("TOURIST"),
  validate(saveItinerarySchema),
  async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof saveItinerarySchema>;

    const tourist = await getTourist(req.user!.id);
    if (!tourist) {
      res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Tourist profile not found." },
      });
      return;
    }

    const saved = await saveItinerary(tourist.id, body);
    res.status(201).json({ success: true, data: saved });
  },
);

// ─── GET /ai/itinerary/:id/export ─────────────────────────────────────────────

router.get(
  "/itinerary/:id/export",
  authMiddleware,
  requireRole("TOURIST"),
  async (req: Request, res: Response) => {
    try {
      const buffer = await exportItinerary(req.params["id"]!);
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="itinerary-${req.params["id"]}.pdf"`,
      );
      res.send(buffer);
    } catch (err) {
      const e = err as { code?: string; status?: number; message: string };
      res.status(e.status ?? 500).json({
        success: false,
        error: { code: e.code ?? "INTERNAL_SERVER_ERROR", message: e.message },
      });
    }
  },
);

// ─── POST /ai/chat ─────────────────────────────────────────────────────────────

const chatSchema = z.object({
  sessionId: z.string().uuid().optional(),
  message: z.string().trim().min(1).max(4000),
});

router.post(
  "/chat",
  authMiddleware,
  requireRole("TOURIST"),
  validate(chatSchema),
  async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof chatSchema>;

    const tourist = await getTourist(req.user!.id);
    if (!tourist) {
      res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Tourist profile not found." },
      });
      return;
    }

    try {
      const result = await chat(
        body.sessionId ?? null,
        tourist.id,
        body.message,
      );
      res.json({ success: true, data: result });
    } catch (err) {
      const e = err as { message?: string; status?: number; code?: string };
      res.status(e.status ?? 500).json({
        success: false,
        error: {
          code: e.code ?? "CHATBOT_ERROR",
          message: e.message ?? "Chatbot unavailable.",
        },
      });
    }
  },
);

// ─── GET /ai/chat/:sessionId ───────────────────────────────────────────────────

router.get(
  "/chat/:sessionId",
  authMiddleware,
  requireRole("TOURIST"),
  async (req: Request, res: Response) => {
    const tourist = await getTourist(req.user!.id);
    if (!tourist) {
      res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Tourist profile not found." },
      });
      return;
    }

    const session = await prisma.chatSession.findUnique({
      where: { id: req.params["sessionId"] },
      include: {
        messages: { orderBy: { createdAt: "asc" } },
      },
    });

    if (!session || session.touristId !== tourist.id) {
      res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Chat session not found." },
      });
      return;
    }

    res.json({ success: true, data: session });
  },
);

// ─── POST /language/translate ─────────────────────────────────────────────────

const translateSchema = z.object({
  phrase: z.string().trim().min(1).max(1000),
  direction: z.enum(["en-am", "am-en"]),
});

router.post(
  "/translate",
  authMiddleware,
  validate(translateSchema),
  async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof translateSchema>;

    try {
      const result = await translate(body.phrase, body.direction);
      res.json({ success: true, data: result });
    } catch (err) {
      const e = err as { code?: string; status?: number; message: string };
      res.status(e.status ?? 500).json({
        success: false,
        error: { code: e.code ?? "INTERNAL_SERVER_ERROR", message: e.message },
      });
    }
  },
);

export default router;

// ─── GET /language/tts ────────────────────────────────────────────────────────
// Proxy Google TTS for Amharic so the browser doesn't get blocked.
// ?text=...&lang=am

router.get(
  "/tts",
  authMiddleware,
  async (req: Request, res: Response) => {
    const text = String(req.query["text"] ?? "").slice(0, 200);
    const lang = String(req.query["lang"] ?? "am");
    if (!text) { res.status(400).end(); return; }

    const url =
      `https://translate.google.com/translate_tts` +
      `?ie=UTF-8&tl=${lang}&client=tw-ob&q=${encodeURIComponent(text)}`;

    try {
      const upstream = await axios.get(url, {
        responseType: "arraybuffer",
        timeout: 8000,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) " +
            "AppleWebKit/537.36 (KHTML, like Gecko) " +
            "Chrome/124.0.0.0 Safari/537.36",
          Referer: "https://translate.google.com/",
        },
      });
      res.setHeader("Content-Type", "audio/mpeg");
      res.setHeader("Cache-Control", "public, max-age=86400");
      res.send(Buffer.from(upstream.data as ArrayBuffer));
    } catch {
      res.status(502).json({ success: false, error: { code: "TTS_UNAVAILABLE", message: "TTS unavailable." } });
    }
  },
);
