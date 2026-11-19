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
  listing: {
    id: string;
    name: string;
    category: string;
    price: number;
    provider: { businessName: string };
  };
  review?: { id: string; rating: number };
}

const STATUS_DETAILS: Record<
  Booking["status"],
  { label: string; tone: string; description: string }
> = {
  PENDING: {
    label: "Awaiting confirmation",
    tone: "border-amber-200 bg-amber-50 text-amber-800",
    description: "The provider is reviewing your request.",
  },
  CONFIRMED: {
    label: "Confirmed",
    tone: "border-emerald-200 bg-emerald-50 text-emerald-800",
    description: "Your booking is confirmed.",
  },
  REJECTED: {
    label: "Not accepted",
    tone: "border-rose-200 bg-rose-50 text-rose-800",
    description: "This booking was not accepted.",
  },
  CANCELLED: {
    label: "Cancelled",
    tone: "border-gray-200 bg-gray-100 text-gray-700",
    description: "This booking has been cancelled.",
  },
};

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
});

function formatDate(date: string) {
  return dateFormatter.format(new Date(date));
}

export default function BookingsPage() {
  const router = useRouter();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reviewModal, setReviewModal] = useState<{
    bookingId: string;
    listingName: string;
  } | null>(null);
  const [reviewForm, setReviewForm] = useState({ rating: "5", text: "" });
  const [reviewLoading, setReviewLoading] = useState(false);

  useEffect(() => {
    void load();
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void load(false);
    };
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () =>
      document.removeEventListener("visibilitychange", refreshWhenVisible);
  }, []);

  async function load(showLoading = true) {
    if (showLoading) setLoading(true);
    setLoadError(false);
    try {
      const res = await api.get("/tourist/bookings");
      const data: unknown = res.data?.data;
      if (!Array.isArray(data)) throw new Error("Unexpected bookings response");
      setBookings(data as Booking[]);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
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
      alert(
        (err as { response?: { data?: { error?: { message?: string } } } })
          ?.response?.data?.error?.message ?? "Could not submit review.",
      );
    } finally {
      setReviewLoading(false);
    }
  }

  const pendingCount = bookings.filter(
    (booking) => booking.status === "PENDING",
  ).length;
  const confirmedCount = bookings.filter(
    (booking) => booking.status === "CONFIRMED",
  ).length;

  if (loading) {
    return (
      <main className="tt-page">
        <header className="tt-page-head">
          <div className="tt-page-head__copy">
            <p className="tt-kicker">Your travel, thoughtfully organized</p>
            <h1 className="tt-title">My bookings</h1>
            <p className="tt-lead">
              Your itinerary requests and confirmed stays, all in one place.
            </p>
          </div>
        </header>
        <section
          aria-label="Loading bookings"
          aria-busy="true"
          className="tt-stack"
        >
          {[0, 1, 2].map((item) => (
            <div key={item} className="tt-card tt-card__body">
              <div className="tt-skeleton h-5 w-2/5" />
              <div className="tt-skeleton mt-4 h-4 w-1/3" />
              <div className="tt-skeleton mt-6 h-16 w-full" />
            </div>
          ))}
          <p className="sr-only" role="status">
            Loading your bookings…
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="tt-page">
      <header className="tt-page-head">
        <div className="tt-page-head__copy">
          <p className="tt-kicker">Your travel, thoughtfully organized</p>
          <h1 className="tt-title">My bookings</h1>
          <p className="tt-lead">
            Review your itinerary requests, keep track of confirmations, and
            manage your plans.
          </p>
        </div>
        {bookings.length > 0 && (
          <div className="flex flex-wrap gap-2" aria-label="Booking overview">
            <span className="tt-badge">
              {bookings.length} {bookings.length === 1 ? "booking" : "bookings"}
            </span>
            {pendingCount > 0 && (
              <span className="tt-badge">{pendingCount} awaiting response</span>
            )}
            {confirmedCount > 0 && (
              <span className="tt-badge">{confirmedCount} confirmed</span>
            )}
          </div>
        )}
        <button
          type="button"
          onClick={() => void load(false)}
          className="tt-button tt-button--outline shrink-0"
          aria-label="Refresh bookings"
        >
          ↻ Refresh
        </button>
      </header>

      {loadError && (
        <div
          className="tt-alert mb-5 flex flex-wrap items-center justify-between gap-3"
          role="alert"
        >
          <span>
            We couldn’t load your bookings. Check your connection and try again.
          </span>
          <button
            type="button"
            onClick={() => void load()}
            className="tt-button tt-button--outline"
          >
            Try again
          </button>
        </div>
      )}

      {bookings.length === 0 ? (
        loadError ? null : (
          <section className="tt-empty" aria-labelledby="empty-bookings-title">
            <div className="tt-empty__icon" aria-hidden="true">
              ▤
            </div>
            <h2 id="empty-bookings-title">Your itinerary starts here</h2>
            <p>
              No bookings yet. When you book a stay or experience, its details
              and status will appear here.
            </p>
          </section>
        )
      ) : (
        <section className="tt-stack" aria-label="Your bookings">
          {bookings.map((booking) => {
            const status = STATUS_DETAILS[booking.status];
            return (
              <article key={booking.id} className="tt-card tt-motion-item">
                <div className="tt-card__body">
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div className="min-w-0">
                      <p className="tt-kicker mb-2">
                        {booking.listing.category}
                      </p>
                      <h2 className="tt-card__title break-words">
                        {booking.listing.name}
                      </h2>
                      <p className="tt-card__copy">
                        Hosted by {booking.listing.provider.businessName}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                      <span
                        className={`inline-flex items-center rounded-full border px-3 py-1.5 text-xs font-semibold ${status.tone}`}
                      >
                        <span
                          className="mr-2 h-1.5 w-1.5 rounded-full bg-current"
                          aria-hidden="true"
                        />
                        {status.label}
                      </span>
                      <span className="tt-muted text-xs">
                        {status.description}
                      </span>
                    </div>
                  </div>

                  <hr className="tt-divider" />
                  <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                    <div className="relative pl-6">
                      <span
                        className="absolute bottom-2 left-[7px] top-2 border-l border-dashed border-[var(--line)]"
                        aria-hidden="true"
                      />
                      <div className="relative mb-5">
                        <span
                          className="absolute -left-6 top-1 h-3.5 w-3.5 rounded-full border-[3px] border-[var(--accent)] bg-[var(--surface)]"
                          aria-hidden="true"
                        />
                        <p className="tt-kicker mb-1">Check-in</p>
                        <p className="text-sm font-semibold">
                          {formatDate(booking.startDate)}
                        </p>
                      </div>
                      <div className="relative">
                        <span
                          className="absolute -left-6 top-1 h-3.5 w-3.5 rounded-full border-[3px] border-[var(--line)] bg-[var(--surface)]"
                          aria-hidden="true"
                        />
                        <p className="tt-kicker mb-1">Check-out</p>
                        <p className="text-sm font-semibold">
                          {formatDate(booking.endDate)}
                        </p>
                      </div>
                    </div>
                    <dl className="grid grid-cols-2 gap-4 rounded-xl bg-[var(--surface-soft)] p-4">
                      <div>
                        <dt className="tt-kicker mb-1">Travelers</dt>
                        <dd className="text-sm font-semibold">
                          {booking.guestCount}{" "}
                          {booking.guestCount === 1 ? "guest" : "guests"}
                        </dd>
                      </div>
                      <div>
                        <dt className="tt-kicker mb-1">Requested</dt>
                        <dd className="text-sm font-semibold">
                          {formatDate(booking.createdAt)}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  {booking.rejectionReason && (
                    <p className="tt-alert mt-4">
                      <span className="font-semibold">Provider’s note:</span>{" "}
                      {booking.rejectionReason}
                    </p>
                  )}

                  <div className="mt-5 flex flex-wrap gap-2">
                    {booking.status === "CONFIRMED" && !booking.review && (
                      <button
                        type="button"
                        onClick={() =>
                          setReviewModal({
                            bookingId: booking.id,
                            listingName: booking.listing.name,
                          })
                        }
                        className="tt-button tt-button--quiet"
                      >
                        <span aria-hidden="true">★</span> Leave a review
                      </button>
                    )}
                    {booking.status === "CONFIRMED" && (
                      <button
                        type="button"
                        onClick={() =>
                          router.push(
                            `/tourist/payment?bookingId=${booking.id}`,
                          )
                        }
                        className="tt-button tt-button--primary"
                      >
                        Pay now <span aria-hidden="true">→</span>
                      </button>
                    )}
                    {(booking.status === "PENDING" ||
                      booking.status === "CONFIRMED") && (
                      <button
                        type="button"
                        onClick={() => handleCancel(booking.id)}
                        className="tt-button tt-button--danger"
                      >
                        Cancel booking
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {reviewModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          role="presentation"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="review-dialog-title"
            className="w-full max-w-lg rounded-[var(--travel-radius)] border border-[var(--line)] bg-[var(--surface)] p-5 text-[var(--text)] shadow-2xl sm:p-7"
          >
            <p className="tt-kicker">Share your experience</p>
            <h2 id="review-dialog-title" className="tt-card__title">
              Review: {reviewModal.listingName}
            </h2>
            <div className="tt-stack mt-5">
              <fieldset>
                <legend className="tt-label">Rating</legend>
                <div className="flex gap-2" aria-label="Choose a rating">
                  {[1, 2, 3, 4, 5].map((rating) => (
                    <button
                      key={rating}
                      type="button"
                      onClick={() =>
                        setReviewForm((form) => ({
                          ...form,
                          rating: String(rating),
                        }))
                      }
                      aria-label={`${rating} ${rating === 1 ? "star" : "stars"}`}
                      aria-pressed={parseInt(reviewForm.rating) === rating}
                      className={`rounded-lg p-1 text-3xl transition ${
                        parseInt(reviewForm.rating) >= rating
                          ? "text-amber-400"
                          : "text-gray-300"
                      }`}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </fieldset>
              <div>
                <label htmlFor="review-text" className="tt-label">
                  Your review
                </label>
                <textarea
                  id="review-text"
                  rows={4}
                  value={reviewForm.text}
                  onChange={(event) =>
                    setReviewForm((form) => ({
                      ...form,
                      text: event.target.value,
                    }))
                  }
                  placeholder="Share what you enjoyed about your experience…"
                  className="tt-textarea"
                />
              </div>
            </div>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setReviewModal(null)}
                className="tt-button tt-button--outline"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleReview}
                disabled={reviewLoading || !reviewForm.text}
                className="tt-button tt-button--primary"
              >
                {reviewLoading ? "Submitting…" : "Submit review"}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
