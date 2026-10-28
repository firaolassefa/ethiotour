"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import api from "@/lib/api";

interface Booking {
  id: string;
  status: "PENDING" | "CONFIRMED" | "REJECTED" | "CANCELLED";
  startDate: string;
  endDate: string;
  guestCount: number;
  rejectionReason?: string;
  createdAt: string;
  listing: { id: string; name: string; category: string; price: number; provider: { businessName: string } };
  review?: { id: string; rating: number };
}

const STATUS_STYLES: Record<string, string> = {
  PENDING: "bg-yellow-100 text-yellow-700",
  CONFIRMED: "bg-green-100 text-green-700",
  REJECTED: "bg-red-100 text-red-700",
  CANCELLED: "bg-gray-100 text-gray-600",
};

export default function BookingsPage() {
  const router = useRouter();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [reviewModal, setReviewModal] = useState<{ bookingId: string; listingName: string } | null>(null);
  const [reviewForm, setReviewForm] = useState({ rating: "5", text: "" });
  const [reviewLoading, setReviewLoading] = useState(false);

  useEffect(() => { void load(); }, []);

  async function load() {
    setLoading(true);
    try {
      const res = await api.get("/tourist/bookings");
      setBookings(res.data.data as Booking[]);
    } catch { /* silent */ } finally { setLoading(false); }
  }

  async function handleCancel(id: string) {
    if (!confirm("Cancel this booking?")) return;
    try {
      await api.delete(`/bookings/${id}`);
      void load();
    } catch {
      alert("Could not cancel booking.");
    }
  }

  async function handleReview() {
    if (!reviewModal) return;
    setReviewLoading(true);
    try {
      await api.post("/reviews", {
        bookingId: reviewModal.bookingId,
        rating: parseInt(reviewForm.rating),
        text: reviewForm.text,
      });
      setReviewModal(null);
      void load();
    } catch (err: unknown) {
      alert((err as { response?: { data?: { error?: { message?: string } } } })
        ?.response?.data?.error?.message ?? "Could not submit review.");
    } finally {
      setReviewLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary-300 border-t-primary-600" />
      </div>
    );
  }

  return (
    <div className="p-6">
      <h1 className="mb-6 text-2xl font-bold text-gray-900">📋 My Bookings</h1>

      {bookings.length === 0 ? (
        <p className="py-12 text-center text-gray-400">No bookings yet. Search for hotels and tours to get started.</p>
      ) : (
        <div className="space-y-4">
          {bookings.map((b) => (
            <div key={b.id} className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-gray-800">{b.listing.name}</h2>
                  <p className="text-sm text-gray-500">by {b.listing.provider.businessName}</p>
                  <p className="mt-1 text-sm text-gray-400">
                    {new Date(b.startDate).toLocaleDateString()} →{" "}
                    {new Date(b.endDate).toLocaleDateString()} · {b.guestCount} guest(s)
                  </p>
                  {b.rejectionReason && (
                    <p className="mt-1 text-sm text-red-500">Reason: {b.rejectionReason}</p>
                  )}
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-sm font-medium ${STATUS_STYLES[b.status] ?? ""}`}
                >
                  {b.status}
                </span>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {b.status === "CONFIRMED" && !b.review && (
                  <button
                    onClick={() => setReviewModal({ bookingId: b.id, listingName: b.listing.name })}
                    className="rounded-lg border border-secondary-300 px-4 py-1.5 text-sm font-medium text-secondary-600 hover:bg-secondary-50"
                  >
                    ⭐ Leave Review
                  </button>
                )}
                {b.status === "CONFIRMED" && (
                  <button
                    onClick={() => router.push(`/tourist/payment?bookingId=${b.id}`)}
                    className="rounded-lg bg-primary-500 px-4 py-1.5 text-sm font-semibold text-white hover:bg-primary-600"
                  >
                    💳 Pay Now
                  </button>
                )}
                {(b.status === "PENDING" || b.status === "CONFIRMED") && (
                  <button
                    onClick={() => handleCancel(b.id)}
                    className="rounded-lg border border-red-200 px-4 py-1.5 text-sm font-medium text-red-500 hover:bg-red-50"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Review modal */}
      {reviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="mb-4 text-lg font-bold text-gray-900">
              Review: {reviewModal.listingName}
            </h2>
            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Rating</label>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      onClick={() => setReviewForm((f) => ({ ...f, rating: String(n) }))}
                      className={`text-2xl transition ${
                        parseInt(reviewForm.rating) >= n ? "text-yellow-400" : "text-gray-300"
                      }`}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Review</label>
                <textarea
                  rows={4}
                  value={reviewForm.text}
                  onChange={(e) => setReviewForm((f) => ({ ...f, text: e.target.value }))}
                  placeholder="Share your experience…"
                  className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-primary-500 focus:outline-none"
                />
              </div>
            </div>
            <div className="mt-4 flex gap-3">
              <button
                onClick={handleReview}
                disabled={reviewLoading || !reviewForm.text}
                className="flex-1 rounded-lg bg-primary-500 py-2 font-semibold text-white hover:bg-primary-600 disabled:opacity-60"
              >
                {reviewLoading ? "Submitting…" : "Submit Review"}
              </button>
              <button
                onClick={() => setReviewModal(null)}
                className="flex-1 rounded-lg border border-gray-300 py-2 text-gray-600 hover:bg-gray-50"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
