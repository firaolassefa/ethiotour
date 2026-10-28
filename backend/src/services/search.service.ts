/**
 * Search service.
 *
 * Filters ACTIVE service listings by category, destination, date overlap,
 * budget, rating, amenities, and other criteria.
 */

import { prisma } from "../lib/prisma";
import { Prisma } from "@prisma/client";

// ─── Types ─────────────────────────────────────────────────────────────────────

export interface AccommodationSearchParams {
  destination?: string;
  checkIn?: string;
  checkOut?: string;
  guests?: number;
  priceMin?: number;
  priceMax?: number;
  rating?: number;
  amenities?: string[];
}

export interface TourSearchParams {
  destination?: string;
  date?: string;
  budgetMax?: number;
  activityType?: string;
  rating?: number;
}

export interface TransportationSearchParams {
  origin?: string;
  destination?: string;
  date?: string;
}

// ─── Average rating helper ─────────────────────────────────────────────────────

async function getListingAvgRating(listingId: string): Promise<number> {
  const agg = await prisma.review.aggregate({
    where: { listingId, isVisible: true },
    _avg: { rating: true },
  });
  return agg._avg.rating !== null ? Math.round(agg._avg.rating * 100) / 100 : 0;
}

// Checks if a listing's availableDates has at least one date in [checkIn, checkOut]
// with remaining capacity (capacity - booked > 0)
function hasAvailability(
  availableDates: unknown,
  checkIn?: string,
  checkOut?: string,
  guests = 1
): boolean {
  if (!Array.isArray(availableDates)) return true; // no date info — include it

  if (!checkIn && !checkOut) return true; // no date filter

  const from = checkIn ? new Date(checkIn) : null;
  const to = checkOut ? new Date(checkOut) : null;

  return availableDates.some((slot: { date: string; capacity: number; booked: number }) => {
    const slotDate = new Date(slot.date);
    const inRange = (!from || slotDate >= from) && (!to || slotDate <= to);
    const hasSpace = (slot.capacity - slot.booked) >= guests;
    return inRange && hasSpace;
  });
}

// ─── Search accommodations ────────────────────────────────────────────────────

export async function searchAccommodations(params: AccommodationSearchParams) {
  const whereBase: Prisma.ServiceListingWhereInput = {
    category: "ACCOMMODATION",
    status: "ACTIVE",
    ...(params.priceMin !== undefined && { price: { gte: params.priceMin } }),
    ...(params.priceMax !== undefined && {
      price: params.priceMin !== undefined
        ? { gte: params.priceMin, lte: params.priceMax }
        : { lte: params.priceMax },
    }),
  };

  // Destination filter — search by destination name via relation
  if (params.destination) {
    const dest = await prisma.destination.findFirst({
      where: { name: { contains: params.destination, mode: "insensitive" }, isActive: true },
      select: { id: true },
    });
    if (dest) {
      (whereBase as Record<string, unknown>)["destinationId"] = dest.id;
    } else {
      return []; // no matching destination
    }
  }

  const listings = await prisma.serviceListing.findMany({
    where: whereBase,
    include: {
      provider: { select: { businessName: true, status: true } },
      reviews: { where: { isVisible: true }, select: { rating: true } },
    },
  });

  // Post-fetch filters (date availability, amenities, rating)
  const results = listings.filter((l) => {
    // Date/capacity check
    if (!hasAvailability(l.availableDates, params.checkIn, params.checkOut, params.guests)) {
      return false;
    }

    // Amenities filter
    if (params.amenities && params.amenities.length > 0) {
      const hasAll = params.amenities.every((a) =>
        l.amenities.some((la) => la.toLowerCase().includes(a.toLowerCase()))
      );
      if (!hasAll) return false;
    }

    return true;
  });

  // Attach avg rating and filter by minimum rating
  const withRatings = results
    .map((l) => {
      const ratings = l.reviews.map((r) => r.rating);
      const avg =
        ratings.length > 0
          ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 100) / 100
          : 0;
      const { reviews: _r, ...rest } = l;
      return { ...rest, averageRating: avg };
    })
    .filter((l) => !params.rating || l.averageRating >= params.rating);

  return withRatings;
}

// ─── Search tours ──────────────────────────────────────────────────────────────

export async function searchTours(params: TourSearchParams) {
  const whereBase: Prisma.ServiceListingWhereInput = {
    category: "TOUR_PACKAGE",
    status: "ACTIVE",
    ...(params.budgetMax !== undefined && { price: { lte: params.budgetMax } }),
  };

  if (params.destination) {
    const dest = await prisma.destination.findFirst({
      where: { name: { contains: params.destination, mode: "insensitive" }, isActive: true },
      select: { id: true },
    });
    if (dest) {
      (whereBase as Record<string, unknown>)["destinationId"] = dest.id;
    } else {
      return [];
    }
  }

  const listings = await prisma.serviceListing.findMany({
    where: whereBase,
    include: {
      provider: { select: { businessName: true, status: true } },
      reviews: { where: { isVisible: true }, select: { rating: true } },
    },
  });

  const results = listings.filter((l) => {
    // Date availability
    if (params.date && !hasAvailability(l.availableDates, params.date, params.date)) {
      return false;
    }

    // Activity type filter (search in amenities or description)
    if (params.activityType) {
      const term = params.activityType.toLowerCase();
      const inAmenities = l.amenities.some((a) => a.toLowerCase().includes(term));
      const inDescription = l.description.toLowerCase().includes(term);
      if (!inAmenities && !inDescription) return false;
    }

    return true;
  });

  const withRatings = results
    .map((l) => {
      const ratings = l.reviews.map((r) => r.rating);
      const avg =
        ratings.length > 0
          ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 100) / 100
          : 0;
      const { reviews: _r, ...rest } = l;
      return { ...rest, averageRating: avg };
    })
    .filter((l) => !params.rating || l.averageRating >= params.rating);

  return withRatings;
}

// ─── Search transportation ─────────────────────────────────────────────────────

export async function searchTransportation(params: TransportationSearchParams) {
  const whereBase: Prisma.ServiceListingWhereInput = {
    category: "TRANSPORTATION",
    status: "ACTIVE",
  };

  const listings = await prisma.serviceListing.findMany({
    where: whereBase,
    include: {
      provider: { select: { businessName: true, status: true } },
      reviews: { where: { isVisible: true }, select: { rating: true } },
    },
  });

  const results = listings.filter((l) => {
    // Origin/destination filter — search in description and name
    if (params.origin || params.destination) {
      const text = (l.name + " " + l.description).toLowerCase();
      if (params.origin && !text.includes(params.origin.toLowerCase())) {
        return false;
      }
      if (params.destination && !text.includes(params.destination.toLowerCase())) {
        return false;
      }
    }

    // Date availability
    if (params.date && !hasAvailability(l.availableDates, params.date, params.date)) {
      return false;
    }

    return true;
  });

  return results.map((l) => {
    const ratings = l.reviews.map((r) => r.rating);
    const avg =
      ratings.length > 0
        ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 100) / 100
        : 0;
    const { reviews: _r, ...rest } = l;
    return { ...rest, averageRating: avg };
  });
}
