/**
 * Booking service.
 *
 * Handles booking lifecycle: create, accept, reject, cancel.
 * Validates capacity from availableDates JSON and emits notifications.
 */

import { prisma } from "../lib/prisma";
import * as notificationService from "./notification.service";

// ─── Types ─────────────────────────────────────────────────────────────────────

export interface CreateBookingParams {
  touristId: string;
  listingId: string;
  startDate: string;
  endDate: string;
  guestCount: number;
}

interface AvailabilitySlot {
  date: string;
  capacity: number;
  booked: number;
}

// ─── Helpers ───────────────────────────────────────────────────────────────────

function checkCapacity(
  availableDates: unknown,
  startDate: string,
  endDate: string,
  guestCount: number
): boolean {
  if (!Array.isArray(availableDates)) return true;

  const from = new Date(startDate);
  const to = new Date(endDate);

  const relevant = (availableDates as AvailabilitySlot[]).filter((slot) => {
    const d = new Date(slot.date);
    return d >= from && d <= to;
  });

  if (relevant.length === 0) return false; // no slots in range

  return relevant.every((slot) => slot.capacity - slot.booked >= guestCount);
}

function decrementCapacity(
  availableDates: unknown,
  startDate: string,
  endDate: string,
  guestCount: number
): AvailabilitySlot[] {
  if (!Array.isArray(availableDates)) return [];

  const from = new Date(startDate);
  const to = new Date(endDate);

  return (availableDates as AvailabilitySlot[]).map((slot) => {
    const d = new Date(slot.date);
    if (d >= from && d <= to) {
      return { ...slot, booked: slot.booked + guestCount };
    }
    return slot;
  });
}

// ─── createBooking ─────────────────────────────────────────────────────────────

export async function createBooking(params: CreateBookingParams) {
  const { touristId, listingId, startDate, endDate, guestCount } = params;

  const listing = await prisma.serviceListing.findUnique({
    where: { id: listingId },
    include: { provider: { include: { user: true } } },
  });

  if (!listing || listing.status !== "ACTIVE") {
    throw Object.assign(new Error("Listing not found or not active."), {
      code: "NOT_FOUND",
      status: 404,
    });
  }

  if (
    !checkCapacity(listing.availableDates, startDate, endDate, guestCount)
  ) {
    throw Object.assign(
      new Error("No available capacity for the selected dates."),
      { code: "BOOKING_UNAVAILABLE", status: 409 }
    );
  }

  const booking = await prisma.booking.create({
    data: {
      touristId,
      listingId,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      guestCount,
      status: "PENDING",
    },
    include: { listing: true, tourist: { include: { user: true } } },
  });

  // Notify provider
  const providerUserId = listing.provider.userId;
  await notificationService.send(
    providerUserId,
    "BOOKING_CREATED",
    `New booking request for "${listing.name}".`,
    { bookingId: booking.id, listingId, touristName: booking.tourist.name }
  );

  return booking;
}

// ─── acceptBooking ─────────────────────────────────────────────────────────────

export async function acceptBooking(bookingId: string, providerUserId: string) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      listing: { include: { provider: true } },
      tourist: { include: { user: true } },
    },
  });

  if (!booking) {
    throw Object.assign(new Error("Booking not found."), {
      code: "NOT_FOUND",
      status: 404,
    });
  }

  if (booking.listing.provider.userId !== providerUserId) {
    throw Object.assign(new Error("Not authorized to manage this booking."), {
      code: "FORBIDDEN",
      status: 403,
    });
  }

  if (booking.status !== "PENDING") {
    throw Object.assign(
      new Error(`Cannot accept a booking with status ${booking.status}.`),
      { code: "INVALID_STATE", status: 409 }
    );
  }

  // Decrement capacity
  const updatedDates = decrementCapacity(
    booking.listing.availableDates,
    booking.startDate.toISOString(),
    booking.endDate.toISOString(),
    booking.guestCount
  );

  const [updated] = await prisma.$transaction([
    prisma.booking.update({
      where: { id: bookingId },
      data: { status: "CONFIRMED" },
    }),
    prisma.serviceListing.update({
      where: { id: booking.listingId },
      data: { availableDates: updatedDates as unknown as import("@prisma/client").Prisma.InputJsonValue },
    }),
  ]);

  // Notify tourist
  await notificationService.send(
    booking.tourist.userId,
    "BOOKING_CONFIRMED",
    `Your booking for "${booking.listing.name}" has been confirmed.`,
    { bookingId }
  );

  return updated;
}

// ─── rejectBooking ─────────────────────────────────────────────────────────────

export async function rejectBooking(
  bookingId: string,
  providerUserId: string,
  reason: string
) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      listing: { include: { provider: true } },
      tourist: { include: { user: true } },
    },
  });

  if (!booking) {
    throw Object.assign(new Error("Booking not found."), {
      code: "NOT_FOUND",
      status: 404,
    });
  }

  if (booking.listing.provider.userId !== providerUserId) {
    throw Object.assign(new Error("Not authorized to manage this booking."), {
      code: "FORBIDDEN",
      status: 403,
    });
  }

  if (booking.status !== "PENDING") {
    throw Object.assign(
      new Error(`Cannot reject a booking with status ${booking.status}.`),
      { code: "INVALID_STATE", status: 409 }
    );
  }

  const updated = await prisma.booking.update({
    where: { id: bookingId },
    data: { status: "REJECTED", rejectionReason: reason },
  });

  // Notify tourist
  await notificationService.send(
    booking.tourist.userId,
    "BOOKING_REJECTED",
    `Your booking for "${booking.listing.name}" was rejected: ${reason}`,
    { bookingId, reason }
  );

  return updated;
}

// ─── cancelBooking ─────────────────────────────────────────────────────────────

export async function cancelBooking(bookingId: string, touristUserId: string) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      listing: { include: { provider: true } },
      tourist: { include: { user: true } },
    },
  });

  if (!booking) {
    throw Object.assign(new Error("Booking not found."), {
      code: "NOT_FOUND",
      status: 404,
    });
  }

  if (booking.tourist.userId !== touristUserId) {
    throw Object.assign(new Error("Not authorized to cancel this booking."), {
      code: "FORBIDDEN",
      status: 403,
    });
  }

  if (!["PENDING", "CONFIRMED"].includes(booking.status)) {
    throw Object.assign(
      new Error(`Cannot cancel a booking with status ${booking.status}.`),
      { code: "INVALID_STATE", status: 409 }
    );
  }

  const updated = await prisma.booking.update({
    where: { id: bookingId },
    data: { status: "CANCELLED" },
  });

  // Notify provider
  await notificationService.send(
    booking.listing.provider.userId,
    "BOOKING_CANCELLED",
    `A booking for "${booking.listing.name}" was cancelled by the tourist.`,
    { bookingId, touristName: booking.tourist.name }
  );

  return updated;
}
