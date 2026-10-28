/**
 * Search routes (public).
 *
 * GET /api/v1/search/accommodations
 * GET /api/v1/search/tours
 * GET /api/v1/search/transportation
 */

import { Router, Request, Response } from "express";
import {
  searchAccommodations,
  searchTours,
  searchTransportation,
} from "../services/search.service";

const router = Router();

// ─── GET /accommodations ───────────────────────────────────────────────────────

router.get("/accommodations", async (req: Request, res: Response) => {
  const {
    destination,
    checkIn,
    checkOut,
    guests,
    priceMin,
    priceMax,
    rating,
    amenities,
  } = req.query as Record<string, string | undefined>;

  const results = await searchAccommodations({
    destination,
    checkIn,
    checkOut,
    guests: guests ? parseInt(guests, 10) : undefined,
    priceMin: priceMin ? parseFloat(priceMin) : undefined,
    priceMax: priceMax ? parseFloat(priceMax) : undefined,
    rating: rating ? parseFloat(rating) : undefined,
    amenities: amenities ? amenities.split(",").map((a) => a.trim()) : undefined,
  });

  res.json({ success: true, data: results });
});

// ─── GET /tours ────────────────────────────────────────────────────────────────

router.get("/tours", async (req: Request, res: Response) => {
  const { destination, date, budgetMax, activityType, rating } =
    req.query as Record<string, string | undefined>;

  const results = await searchTours({
    destination,
    date,
    budgetMax: budgetMax ? parseFloat(budgetMax) : undefined,
    activityType,
    rating: rating ? parseFloat(rating) : undefined,
  });

  res.json({ success: true, data: results });
});

// ─── GET /transportation ───────────────────────────────────────────────────────

router.get("/transportation", async (req: Request, res: Response) => {
  const { origin, destination, date } = req.query as Record<
    string,
    string | undefined
  >;

  const results = await searchTransportation({ origin, destination, date });

  res.json({ success: true, data: results });
});

export default router;
