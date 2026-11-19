"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import { USD_TO_ETB } from "@/lib/price";

interface Booking {
  id: string;
  status: string;
  startDate: string;
  endDate: string;
  guestCount: number;
  listing: { name: string; price: number; provider: { businessName: string } };
}

export default function PaymentPage() {
  const router = useRouter();
  const [bookingId, setBookingId] = useState<string | null>(null);
  const [paymentStatus, setPaymentStatus] = useState<string | null>(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setBookingId(params.get("bookingId"));
    setPaymentStatus(params.get("payment"));
  }, []);

  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!bookingId) return;
    api
      .get("/tourist/bookings")
      .then((res) => {
        const all = res.data.data as Booking[];
        setBooking(all.find((b) => b.id === bookingId) ?? null);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [bookingId]);

  async function handlePay() {
    if (!bookingId) return;
    setPaying(true);
    setError("");
    try {
      const res = await api.post("/payments/initialize", { bookingId });
      const { checkoutUrl } = res.data.data as { checkoutUrl: string };
      window.location.href = checkoutUrl;
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { error?: { message?: string } } } })
          ?.response?.data?.error?.message ??
          "Payment failed. Please try again.",
      );
      setPaying(false);
    }
  }

  if (paymentStatus === "success") {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-lg">
          <div className="mb-4 text-6xl">✅</div>
          <h1 className="mb-2 text-2xl font-bold text-gray-900">
            Payment Successful!
          </h1>
          <p className="mb-6 text-gray-500">
            Your booking has been confirmed. Check your bookings for details.
          </p>
          <button
            onClick={() => router.push("/tourist/bookings")}
            className="rounded-lg bg-primary-500 px-6 py-2.5 font-semibold text-white hover:bg-primary-600"
          >
            View My Bookings
          </button>
        </div>
      </div>
    );
  }

  if (!bookingId) {
    return (
      <div className="p-8 text-center text-gray-400">
        No booking selected.{" "}
        <button
          onClick={() => router.back()}
          className="text-primary-600 underline"
        >
          Go back
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary-300 border-t-primary-600" />
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="p-8 text-center text-gray-400">Booking not found.</div>
    );
  }

  const total = booking.listing.price * booking.guestCount;

  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-lg">
        <h1 className="mb-6 text-2xl font-bold text-gray-900">
          💳 Complete Payment
        </h1>

        <div className="mb-6 rounded-xl bg-gray-50 p-4">
          <h2 className="mb-3 font-semibold text-gray-800">Booking Summary</h2>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Service</span>
              <span className="font-medium">{booking.listing.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Provider</span>
              <span>{booking.listing.provider.businessName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Check-in</span>
              <span>{new Date(booking.startDate).toLocaleDateString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Check-out</span>
              <span>{new Date(booking.endDate).toLocaleDateString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Guests</span>
              <span>{booking.guestCount}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Price/unit</span>
              <span>
                ETB{" "}
                {(booking.listing.price * USD_TO_ETB).toLocaleString("en-ET")}
              </span>
            </div>
            <div className="mt-2 flex justify-between border-t pt-2 font-bold">
              <span>Total</span>
              <span className="text-primary-600">
                ETB {(total * USD_TO_ETB).toLocaleString("en-ET")}
              </span>
            </div>
          </div>
        </div>

        <div className="mb-6 rounded-xl border border-primary-200 bg-primary-50 p-4">
          <div className="flex items-center gap-3">
            <span className="text-2xl">🇪🇹</span>
            <div>
              <p className="font-semibold text-gray-800">Pay with Chapa</p>
              <p className="text-sm text-gray-500">
                Ethiopian payment gateway — Telebirr, CBE Birr, bank cards
              </p>
            </div>
          </div>
        </div>

        {error && (
          <p className="mb-4 rounded bg-red-50 px-3 py-2 text-sm text-red-600">
            {error}
          </p>
        )}

        <button
          onClick={handlePay}
          disabled={paying}
          className="w-full rounded-lg bg-primary-500 py-3 font-bold text-white hover:bg-primary-600 disabled:opacity-60"
        >
          {paying
            ? "Redirecting to Chapa…"
            : `Pay ETB ${(total * USD_TO_ETB).toLocaleString("en-ET")}`}
        </button>

        <button
          onClick={() => router.back()}
          className="mt-3 w-full rounded-lg border border-gray-300 py-2.5 text-gray-600 hover:bg-gray-50"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
