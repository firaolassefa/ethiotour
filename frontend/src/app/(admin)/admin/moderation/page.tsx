"use client";

import { useState, useEffect, useCallback } from "react";
import api from "@/lib/api";

type ModerationTab = "bookings" | "reviews" | "tourists";

interface Booking {
  id: string;
  status: string;
  startDate: string;
  endDate: string;
  createdAt: string;
  tourist: { name: string; user: { email: string } };
  listing: { name: string; category: string; provider: { businessName: string } };
}

interface Review {
  id: string;
  rating: number;
  text: string;
  sentiment: string;
  isVisible: boolean;
  createdAt: string;
  tourist: { name: string };
  listing?: { name: string };
  destination?: { name: string };
}

interface Tourist {
  id: string;
  name: string;
  createdAt: string;
  user: { id: string; email: string; isActive: boolean };
}

const STATUS_STYLES: Record<string, string> = {
  PENDING: "bg-yellow-100 text-yellow-700",
  CONFIRMED: "bg-green-100 text-green-700",
  REJECTED: "bg-red-100 text-red-700",
  CANCELLED: "bg-gray-100 text-gray-600",
};

const SENTIMENT_STYLES: Record<string, string> = {
  POSITIVE: "bg-green-100 text-green-700",
  NEGATIVE: "bg-red-100 text-red-700",
  NEUTRAL: "bg-gray-100 text-gray-600",
};

export default function AdminModerationPage() {
  const [tab, setTab] = useState<ModerationTab>("bookings");
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [tourists, setTourists] = useState<Tourist[]>([]);
  const [loading, setLoading] = useState(false);

  // Booking filters
  const [bFilters, setBFilters] = useState({ status: "", dateFrom: "", dateTo: "" });

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (bFilters.status) params.set("status", bFilters.status);
      if (bFilters.dateFrom) params.set("dateFrom", bFilters.dateFrom);
      if (bFilters.dateTo) params.set("dateTo", bFilters.dateTo);
      const res = await api.get(`/admin/bookings?${params}`);
      setBookings(res.data.data as Booking[]);
    } catch { /* silent */ }
    finally { setLoading(false); }
  }, [bFilters]);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/admin/reviews");
      setReviews(res.data.data as Review[]);
    } catch { /* silent */ }
    finally { setLoading(false); }
  }, []);

  const loadTourists = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/admin/tourists");
      setTourists(res.data.data as Tourist[]);
    } catch { /* silent */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    if (tab === "bookings") void loadBookings();
    else if (tab === "reviews") void loadReviews();
    else void loadTourists();
  }, [tab, loadBookings, loadReviews, loadTourists]);

  async function removeReview(id: string) {
    if (!confirm("Remove this review from public display?")) return;
    try {
      await api.delete(`/admin/reviews/${id}`);
      setReviews((r) => r.filter((rv) => rv.id !== id));
    } catch { alert("Could not remove review."); }
  }

  async function deactivateTourist(userId: string, touristId: string) {
    if (!confirm("Deactivate this tourist account?")) return;
    try {
      await api.patch(`/admin/tourists/${touristId}/deactivate`);
      setTourists((t) =>
        t.map((tourist) =>
          tourist.user.id === userId
            ? { ...tourist, user: { ...tourist.user, isActive: false } }
            : tourist
        )
      );
    } catch { alert("Could not deactivate account."); }
  }

  async function deleteTourist(touristId: string) {
    if (!confirm("Permanently delete this tourist account? This cannot be undone.")) return;
    try {
      await api.delete(`/admin/tourists/${touristId}`);
      setTourists((t) => t.filter((tourist) => tourist.id !== touristId));
    } catch { alert("Could not delete account."); }
  }

  const TABS: { key: ModerationTab; label: string }[] = [
    { key: "bookings", label: "🔍 Bookings" },
    { key: "reviews", label: "⭐ Reviews" },
    { key: "tourists", label: "👤 Tourists" },
  ];

  return (
    <div className="p-6">
      <h1 className="mb-6 text-2xl font-bold text-gray-900">🛡️ Moderation</h1>

      {/* Tabs */}
      <div className="mb-6 flex gap-2">
        {TABS.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              tab === key ? "bg-red-600 text-white" : "bg-white text-gray-600 hover:bg-gray-100"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading && (
        <div className="flex justify-center py-8">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-red-300 border-t-red-600" />
        </div>
      )}

      {/* ── BOOKINGS TAB ── */}
      {tab === "bookings" && !loading && (
        <>
          {/* Filters */}
          <form
            onSubmit={(e) => { e.preventDefault(); void loadBookings(); }}
            className="mb-4 flex flex-wrap gap-3 rounded-xl bg-white p-4 shadow-sm"
          >
            <select
              value={bFilters.status}
              onChange={(e) => setBFilters((f) => ({ ...f, status: e.target.value }))}
              className="rounded border border-gray-300 px-3 py-1.5 text-sm focus:outline-none"
            >
              <option value="">All statuses</option>
              {["PENDING", "CONFIRMED", "REJECTED", "CANCELLED"].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <input
              type="date" value={bFilters.dateFrom}
              onChange={(e) => setBFilters((f) => ({ ...f, dateFrom: e.target.value }))}
              className="rounded border border-gray-300 px-3 py-1.5 text-sm focus:outline-none"
              placeholder="From"
            />
            <input
              type="date" value={bFilters.dateTo}
              onChange={(e) => setBFilters((f) => ({ ...f, dateTo: e.target.value }))}
              className="rounded border border-gray-300 px-3 py-1.5 text-sm focus:outline-none"
              placeholder="To"
            />
            <button
              type="submit"
              className="rounded-lg bg-red-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-red-700"
            >
              Filter
            </button>
          </form>

          {bookings.length === 0 ? (
            <p className="py-8 text-center text-gray-400">No bookings found.</p>
          ) : (
            <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
              <table className="w-full text-sm">
                <thead className="border-b bg-gray-50 text-left text-gray-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">Tourist</th>
                    <th className="px-4 py-3 font-medium">Listing</th>
                    <th className="px-4 py-3 font-medium">Provider</th>
                    <th className="px-4 py-3 font-medium">Dates</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {bookings.map((b) => (
                    <tr key={b.id} className="border-b last:border-0 hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <p className="font-medium text-gray-800">{b.tourist.name}</p>
                        <p className="text-xs text-gray-400">{b.tourist.user.email}</p>
                      </td>
                      <td className="px-4 py-3 text-gray-600">{b.listing.name}</td>
                      <td className="px-4 py-3 text-gray-500">{b.listing.provider.businessName}</td>
                      <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                        {new Date(b.startDate).toLocaleDateString()} →{" "}
                        {new Date(b.endDate).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_STYLES[b.status] ?? ""}`}>
                          {b.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* ── REVIEWS TAB ── */}
      {tab === "reviews" && !loading && (
        <>
          {reviews.length === 0 ? (
            <div className="rounded-xl bg-white p-8 text-center shadow-sm">
              <p className="text-gray-400">
                Reviews are managed per destination or listing. Visit a destination page to see reviews,
                or use the API directly at{" "}
                <code className="rounded bg-gray-100 px-1 text-xs">/admin/reviews/:id</code> to remove specific reviews.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {reviews.map((r) => (
                <div key={r.id} className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1">
                      <div className="mb-1 flex items-center gap-2">
                        <span className="font-medium text-gray-800">{r.tourist.name}</span>
                        <span className="text-yellow-400">{"★".repeat(r.rating)}</span>
                        <span className={`rounded-full px-2 py-0.5 text-xs ${SENTIMENT_STYLES[r.sentiment] ?? ""}`}>
                          {r.sentiment}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600">{r.text}</p>
                    </div>
                    <button
                      onClick={() => removeReview(r.id)}
                      className="rounded border border-red-200 px-3 py-1 text-xs text-red-500 hover:bg-red-50"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* ── TOURISTS TAB ── */}
      {tab === "tourists" && !loading && (
        <>
          {tourists.length === 0 ? (
            <p className="py-8 text-center text-gray-400">No tourists registered.</p>
          ) : (
            <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
              <table className="w-full text-sm">
                <thead className="border-b bg-gray-50 text-left text-gray-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">Name</th>
                    <th className="px-4 py-3 font-medium">Email</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Joined</th>
                    <th className="px-4 py-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {tourists.map((t) => (
                    <tr key={t.id} className="border-b last:border-0 hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium text-gray-800">{t.name}</td>
                      <td className="px-4 py-3 text-gray-500">{t.user.email}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-xs ${
                          t.user.isActive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"
                        }`}>
                          {t.user.isActive ? "Active" : "Deactivated"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-400">
                        {new Date(t.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-2">
                          {t.user.isActive && (
                            <button
                              onClick={() => deactivateTourist(t.user.id, t.id)}
                              className="rounded border border-yellow-300 px-2 py-1 text-xs text-yellow-600 hover:bg-yellow-50"
                            >
                              Deactivate
                            </button>
                          )}
                          <button
                            onClick={() => deleteTourist(t.id)}
                            className="rounded border border-red-200 px-2 py-1 text-xs text-red-500 hover:bg-red-50"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
