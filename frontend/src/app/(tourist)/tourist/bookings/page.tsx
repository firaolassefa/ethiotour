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
    provider: { businessName: string; contactEmail: string; contactPhone: string };
  };
  review?: { id: string; rating: number };
  payment?: {
    txRef: string;
    amount: number;
    currency: string;
    status: string;
    provider: string;
    paidAt: string | null;
  };
}

// Category display helpers
const CATEGORY_DISPLAY: Record<string, { icon: string; label: string; color: string }> = {
  ACCOMMODATION:  { icon: "🏨", label: "Hotel",         color: "bg-blue-50 text-blue-700" },
  TOUR_PACKAGE:   { icon: "🎒", label: "Tour Package",  color: "bg-amber-50 text-amber-700" },
  TRANSPORTATION: { icon: "🚗", label: "Transport",     color: "bg-purple-50 text-purple-700" },
};
function getCat(cat: string) {
  return CATEGORY_DISPLAY[cat] ?? { icon: "📋", label: cat, color: "bg-gray-100 text-gray-600" };
}

// Status display
const STATUS_DETAILS: Record<Booking["status"], { label: string; dot: string; badge: string; desc: string }> = {
  PENDING:   { label: "Awaiting confirmation", dot: "bg-amber-400",   badge: "border-amber-200 bg-amber-50 text-amber-800",   desc: "The provider is reviewing your request." },
  CONFIRMED: { label: "Confirmed",             dot: "bg-emerald-400", badge: "border-emerald-200 bg-emerald-50 text-emerald-800", desc: "Your booking is confirmed." },
  REJECTED:  { label: "Not accepted",          dot: "bg-rose-400",    badge: "border-rose-200 bg-rose-50 text-rose-800",       desc: "This booking was not accepted." },
  CANCELLED: { label: "Cancelled",             dot: "bg-gray-300",    badge: "border-gray-200 bg-gray-100 text-gray-600",      desc: "This booking has been cancelled." },
};

const fmt = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" });
const fmtDate = (d: string) => fmt.format(new Date(d));

const USD_TO_ETB = 57;

export default function BookingsPage() {
  const router = useRouter();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [cancelModal, setCancelModal] = useState<string | null>(null);  // bookingId
  const [cancelLoading, setCancelLoading] = useState(false);
  const [reviewModal, setReviewModal] = useState<{ bookingId: string; listingName: string } | null>(null);
  const [reviewForm, setReviewForm] = useState({ rating: "5", text: "" });
  const [reviewLoading, setReviewLoading] = useState(false);

  useEffect(() => {
    void load();
    const refresh = () => { if (document.visibilityState === "visible") void load(false); };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, []);

  async function load(showLoading = true) {
    if (showLoading) setLoading(true);
    setLoadError(false);
    try {
      const res = await api.get("/tourist/bookings");
      const data: unknown = res.data?.data;
      if (!Array.isArray(data)) throw new Error();
      setBookings(data as Booking[]);
    } catch { setLoadError(true); }
    finally { setLoading(false); }
  }

  async function handleCancel() {
    if (!cancelModal) return;
    setCancelLoading(true);
    try {
      await api.delete(`/bookings/${cancelModal}`);
      setCancelModal(null);
      void load();
    } catch { alert("Could not cancel booking."); }
    finally { setCancelLoading(false); }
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
      alert((err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message ?? "Could not submit review.");
    } finally { setReviewLoading(false); }
  }

  const pendingCount   = bookings.filter(b => b.status === "PENDING").length;
  const confirmedCount = bookings.filter(b => b.status === "CONFIRMED").length;
  const paidCount      = bookings.filter(b => b.payment?.status === "COMPLETED").length;

  if (loading) return (
    <main className="tt-page">
      <header className="tt-page-head">
        <div className="tt-page-head__copy">
          <p className="tt-kicker">Your travel, organized</p>
          <h1 className="tt-title">My Bookings</h1>
        </div>
      </header>
      <section className="tt-stack" aria-busy="true">
        {[0, 1, 2].map(i => (
          <div key={i} className="tt-card tt-card__body">
            <div className="tt-skeleton h-5 w-2/5" />
            <div className="tt-skeleton mt-4 h-4 w-1/3" />
            <div className="tt-skeleton mt-6 h-16 w-full" />
          </div>
        ))}
      </section>
    </main>
  );

  return (
    <main className="tt-page">
      <header className="tt-page-head">
        <div className="tt-page-head__copy">
          <p className="tt-kicker">Your travel, organized</p>
          <h1 className="tt-title">My Bookings</h1>
          <p className="tt-lead">Track your bookings, payments, and trips all in one place.</p>
        </div>
        {bookings.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <span className="tt-badge">{bookings.length} total</span>
            {pendingCount > 0   && <span className="tt-badge">⏳ {pendingCount} pending</span>}
            {confirmedCount > 0 && <span className="tt-badge">✅ {confirmedCount} confirmed</span>}
            {paidCount > 0      && <span className="tt-badge">💰 {paidCount} paid</span>}
          </div>
        )}
        <button type="button" onClick={() => void load(false)}
          className="tt-button tt-button--outline shrink-0" aria-label="Refresh">↻ Refresh</button>
      </header>

      {loadError && (
        <div className="tt-alert mb-5 flex flex-wrap items-center justify-between gap-3" role="alert">
          <span>Could not load bookings. Check your connection.</span>
          <button onClick={() => void load()} className="tt-button tt-button--outline">Try again</button>
        </div>
      )}

      {bookings.length === 0 && !loadError ? (
        <section className="tt-empty" aria-labelledby="empty-title">
          <div className="tt-empty__icon" aria-hidden="true">🗓️</div>
          <h2 id="empty-title">No bookings yet</h2>
          <p>When you book a hotel, tour, or guide it will appear here.</p>
          <button onClick={() => router.push("/tourist/destinations")}
            className="tt-button tt-button--primary mt-4">Explore destinations</button>
        </section>
      ) : (
        <section className="tt-stack" aria-label="Your bookings">
          {bookings.map(booking => {
            const status = STATUS_DETAILS[booking.status];
            const cat    = getCat(booking.listing.category);
            const isPaid = booking.payment?.status === "COMPLETED";
            const nights = Math.max(1, Math.round((new Date(booking.endDate).getTime() - new Date(booking.startDate).getTime()) / 86400000));
            const totalETB = Math.round(booking.listing.price * booking.guestCount * nights * USD_TO_ETB);

            return (
              <article key={booking.id} className="tt-card tt-motion-item overflow-hidden">
                {/* Top colour bar by status */}
                <div className={`h-1 w-full ${
                  booking.status === "CONFIRMED" ? "bg-emerald-400" :
                  booking.status === "PENDING"   ? "bg-amber-400" :
                  booking.status === "REJECTED"  ? "bg-rose-400" : "bg-gray-300"
                }`} />

                <div className="tt-card__body">
                  {/* Header row */}
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div className="min-w-0 flex items-start gap-3">
                      {/* Category icon */}
                      <div className={`flex-shrink-0 h-11 w-11 rounded-xl flex items-center justify-center text-xl ${cat.color}`}>
                        {cat.icon}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">{cat.label}</p>
                        <h2 className="tt-card__title break-words">{booking.listing.name}</h2>
                        <p className="tt-card__copy text-sm">by {booking.listing.provider.businessName}</p>
                      </div>
                    </div>
                    {/* Status badge */}
                    <div className="flex flex-col items-start gap-1 sm:items-end flex-shrink-0">
                      <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${status.badge}`}>
                        <span className={`h-2 w-2 rounded-full ${status.dot}`} />
                        {status.label}
                      </span>
                      <span className="text-xs text-gray-400">{status.desc}</span>
                    </div>
                  </div>

                  <hr className="tt-divider" />

                  {/* Dates + details grid */}
                  <div className="grid gap-4 sm:grid-cols-2">
                    {/* Dates */}
                    <div className="flex gap-4 items-center">
                      <div className="text-center">
                        <p className="text-xs text-gray-400 font-semibold uppercase tracking-wide mb-1">Check-in</p>
                        <p className="text-sm font-bold text-gray-800">{fmtDate(booking.startDate)}</p>
                      </div>
                      <div className="flex-1 border-t-2 border-dashed border-gray-200 relative">
                        <span className="absolute -top-3 left-1/2 -translate-x-1/2 text-gray-300 text-sm">✈️</span>
                      </div>
                      <div className="text-center">
                        <p className="text-xs text-gray-400 font-semibold uppercase tracking-wide mb-1">Check-out</p>
                        <p className="text-sm font-bold text-gray-800">{fmtDate(booking.endDate)}</p>
                      </div>
                    </div>

                    {/* Info grid */}
                    <div className="grid grid-cols-3 gap-2 rounded-xl bg-[var(--surface-soft)] p-3 text-center">
                      <div>
                        <p className="text-xs text-gray-400 mb-1">Guests</p>
                        <p className="text-sm font-bold">{booking.guestCount}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-400 mb-1">Nights</p>
                        <p className="text-sm font-bold">{nights}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-400 mb-1">Total</p>
                        <p className="text-sm font-bold text-primary-600">ETB {totalETB.toLocaleString()}</p>
                      </div>
                    </div>
                  </div>

                  {/* Rejection reason */}
                  {booking.rejectionReason && (
                    <div className="mt-4 rounded-xl bg-rose-50 border border-rose-200 p-3 text-sm text-rose-700">
                      <span className="font-bold">Reason: </span>{booking.rejectionReason}
                    </div>
                  )}

                  {/* Payment receipt */}
                  {isPaid && booking.payment && (
                    <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 overflow-hidden">
                      <div className="flex items-center justify-between px-4 py-3 bg-emerald-100">
                        <div className="flex items-center gap-2">
                          <span className="text-lg">💰</span>
                          <span className="font-bold text-emerald-800 text-sm">Payment Confirmed</span>
                        </div>
                        <span className="rounded-full bg-emerald-500 px-3 py-0.5 text-xs font-bold text-white">✓ PAID</span>
                      </div>
                      <div className="p-4 grid grid-cols-2 gap-2 text-xs text-emerald-700">
                        <div>
                          <p className="text-emerald-400 mb-0.5">Amount</p>
                          <p className="font-bold">ETB {Math.round(booking.payment.amount * USD_TO_ETB).toLocaleString()}</p>
                        </div>
                        <div>
                          <p className="text-emerald-400 mb-0.5">Method</p>
                          <p className="font-bold">{booking.payment.provider.replace(/_/g, " ")}</p>
                        </div>
                        <div className="col-span-2">
                          <p className="text-emerald-400 mb-0.5">Transaction ID</p>
                          <p className="font-mono font-bold text-xs break-all">{booking.payment.txRef}</p>
                        </div>
                        <div>
                          <p className="text-emerald-400 mb-0.5">Paid on</p>
                          <p className="font-bold">{booking.payment.paidAt ? new Date(booking.payment.paidAt).toLocaleDateString() : "—"}</p>
                        </div>
                      </div>
                      <div className="px-4 pb-3 text-xs text-emerald-600 border-t border-emerald-200 pt-2">
                        <span className="font-bold">📞 Provider: </span>
                        {booking.listing.provider.contactEmail} · {booking.listing.provider.contactPhone}
                      </div>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="mt-4 flex flex-wrap gap-2">
                    {/* Pay now — only if confirmed and not yet paid */}
                    {booking.status === "CONFIRMED" && !isPaid && (
                      <button onClick={() => router.push(`/tourist/payment?bookingId=${booking.id}`)}
                        className="tt-button tt-button--primary">
                        💳 Pay now →
                      </button>
                    )}
                    {/* Review — only if confirmed AND paid */}
                    {booking.status === "CONFIRMED" && isPaid && !booking.review && (
                      <button onClick={() => { setReviewModal({ bookingId: booking.id, listingName: booking.listing.name }); setReviewForm({ rating: "5", text: "" }); }}
                        className="tt-button tt-button--quiet">
                        ★ Leave a review
                      </button>
                    )}
                    {/* Review given */}
                    {booking.review && (
                      <span className="tt-button tt-button--quiet opacity-60 cursor-default">
                        ★ Reviewed ({booking.review.rating}/5)
                      </span>
                    )}
                    {/* Cancel — only if not yet resolved */}
                    {(booking.status === "PENDING" || booking.status === "CONFIRMED") && !isPaid && (
                      <button onClick={() => setCancelModal(booking.id)}
                        className="tt-button tt-button--danger">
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

      {/* ── Cancel confirmation modal ─────────────────────────────── */}
      {cancelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
            <div className="text-center mb-4">
              <div className="text-4xl mb-2">⚠️</div>
              <h2 className="text-lg font-bold text-gray-900">Cancel this booking?</h2>
              <p className="text-sm text-gray-500 mt-1">This action cannot be undone. The provider will be notified.</p>
            </div>
            <div className="flex gap-3">
              <button onClick={() => setCancelModal(null)}
                className="flex-1 rounded-xl border border-gray-200 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-50">
                Keep booking
              </button>
              <button onClick={() => void handleCancel()} disabled={cancelLoading}
                className="flex-1 rounded-xl bg-rose-500 py-2.5 text-sm font-bold text-white hover:bg-rose-600 disabled:opacity-60">
                {cancelLoading ? "Cancelling…" : "Yes, cancel"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Review modal ─────────────────────────────────────────── */}
      {reviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <section role="dialog" aria-modal="true" aria-labelledby="review-title"
            className="w-full max-w-lg rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-2xl">
            <p className="tt-kicker">Share your experience</p>
            <h2 id="review-title" className="tt-card__title">Review: {reviewModal.listingName}</h2>
            <div className="tt-stack mt-5">
              <fieldset>
                <legend className="tt-label">Your rating</legend>
                <div className="flex gap-1 mt-2">
                  {[1, 2, 3, 4, 5].map(r => (
                    <button key={r} type="button" onClick={() => setReviewForm(f => ({ ...f, rating: String(r) }))}
                      aria-label={`${r} star${r > 1 ? "s" : ""}`} aria-pressed={parseInt(reviewForm.rating) >= r}
                      className={`text-4xl transition hover:scale-110 ${parseInt(reviewForm.rating) >= r ? "text-amber-400" : "text-gray-200"}`}>
                      ★
                    </button>
                  ))}
                  <span className="ml-3 self-center text-sm font-semibold text-gray-600">
                    {["", "Poor", "Fair", "Good", "Very good", "Excellent"][parseInt(reviewForm.rating)]}
                  </span>
                </div>
              </fieldset>
              <div>
                <label htmlFor="review-text" className="tt-label">Your review</label>
                <textarea id="review-text" rows={4} value={reviewForm.text}
                  onChange={e => setReviewForm(f => ({ ...f, text: e.target.value }))}
                  placeholder="What did you enjoy? What could be better?"
                  className="tt-textarea" />
              </div>
            </div>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button onClick={() => setReviewModal(null)} className="tt-button tt-button--outline">Cancel</button>
              <button onClick={handleReview} disabled={reviewLoading || !reviewForm.text.trim()}
                className="tt-button tt-button--primary">
                {reviewLoading ? "Submitting…" : "Submit review"}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
