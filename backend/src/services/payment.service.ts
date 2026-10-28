/**
 * Chapa Payment Service
 * Ethiopian payment gateway integration — https://chapa.co
 *
 * Flow:
 * 1. initializePayment() → returns checkout_url, tourist redirects there
 * 2. Chapa calls our webhook at POST /api/v1/payments/webhook
 * 3. verifyPayment() confirms the transaction
 * 4. Booking status updated to CONFIRMED
 */

import axios from "axios";
import { prisma } from "../lib/prisma";
import * as notificationService from "./notification.service";

const CHAPA_BASE_URL = "https://api.chapa.co/v1";
const CHAPA_SECRET_KEY = process.env["CHAPA_SECRET_KEY"] ?? "";

export interface ChapaInitParams {
  bookingId: string;
  touristId: string;
  amount: number;          // ETB
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  returnUrl: string;       // frontend redirect after payment
  callbackUrl: string;     // backend webhook
}

export interface ChapaInitResponse {
  status: string;
  message: string;
  data: {
    checkout_url: string;
  };
}

export interface ChapaVerifyResponse {
  status: string;
  message: string;
  data: {
    first_name: string;
    last_name: string;
    email: string;
    currency: string;
    amount: string;
    charge: string;
    mode: string;
    method: string;
    type: string;
    status: "success" | "failed" | "pending";
    reference: string;
    tx_ref: string;
    created_at: string;
    updated_at: string;
  };
}

/**
 * Generate a unique transaction reference
 */
function generateTxRef(bookingId: string): string {
  const ts = Date.now().toString(36);
  const short = bookingId.replace(/-/g, "").slice(0, 8);
  return `ST-${short}-${ts}`.toUpperCase();
}

/**
 * Initialize a Chapa payment for a booking.
 * Returns the Chapa checkout URL to redirect the tourist.
 */
export async function initializePayment(params: ChapaInitParams): Promise<{
  checkoutUrl: string;
  txRef: string;
}> {
  const txRef = generateTxRef(params.bookingId);

  const payload = {
    amount: params.amount.toString(),
    currency: "ETB",
    email: params.email,
    first_name: params.firstName,
    last_name: params.lastName,
    phone_number: params.phone ?? "",
    tx_ref: txRef,
    callback_url: params.callbackUrl,
    return_url: params.returnUrl,
    "customization[title]": "Smart Tourism Ethiopia",
    "customization[description]": `Booking payment for booking #${params.bookingId}`,
  };

  const response = await axios.post<ChapaInitResponse>(
    `${CHAPA_BASE_URL}/transaction/initialize`,
    payload,
    {
      headers: {
        Authorization: `Bearer ${CHAPA_SECRET_KEY}`,
        "Content-Type": "application/json",
      },
    }
  );

  if (response.data.status !== "success") {
    throw Object.assign(
      new Error(response.data.message ?? "Chapa initialization failed"),
      { code: "PAYMENT_ERROR", status: 502 }
    );
  }

  // Persist payment record
  await prisma.payment.create({
    data: {
      bookingId: params.bookingId,
      txRef,
      amount: params.amount,
      currency: "ETB",
      status: "PENDING",
      provider: "CHAPA",
    },
  });

  return {
    checkoutUrl: response.data.data.checkout_url,
    txRef,
  };
}

/**
 * Verify a Chapa transaction after payment.
 * Called by the webhook handler.
 */
export async function verifyPayment(txRef: string): Promise<{
  success: boolean;
  status: string;
}> {
  const response = await axios.get<ChapaVerifyResponse>(
    `${CHAPA_BASE_URL}/transaction/verify/${txRef}`,
    {
      headers: {
        Authorization: `Bearer ${CHAPA_SECRET_KEY}`,
      },
    }
  );

  const paymentData = response.data.data;
  const isSuccess = paymentData.status === "success";

  // Update payment record
  const payment = await prisma.payment.findUnique({ where: { txRef } });

  if (payment) {
    await prisma.payment.update({
      where: { txRef },
      data: {
        status: isSuccess ? "COMPLETED" : "FAILED",
        chapaReference: paymentData.reference,
        paidAt: isSuccess ? new Date() : null,
      },
    });

    if (isSuccess) {
      // Update booking to CONFIRMED
      const booking = await prisma.booking.findUnique({
        where: { id: payment.bookingId },
        include: {
          tourist: { include: { user: true } },
          listing: { include: { provider: true } },
        },
      });

      if (booking) {
        await prisma.booking.update({
          where: { id: booking.id },
          data: { status: "CONFIRMED" },
        });

        // Notify tourist
        await notificationService.send(
          booking.tourist.userId,
          "PAYMENT_COMPLETED",
          `Payment confirmed for your booking of "${booking.listing.name}". Your trip is booked!`,
          { bookingId: booking.id, txRef, amount: payment.amount }
        );

        // Notify provider
        await notificationService.send(
          booking.listing.provider.userId,
          "BOOKING_CONFIRMED",
          `New confirmed booking for "${booking.listing.name}" — payment received.`,
          { bookingId: booking.id }
        );
      }
    }
  }

  return { success: isSuccess, status: paymentData.status };
}

/**
 * Get payment details for a booking
 */
export async function getPaymentByBooking(bookingId: string) {
  return prisma.payment.findUnique({ where: { bookingId } });
}
