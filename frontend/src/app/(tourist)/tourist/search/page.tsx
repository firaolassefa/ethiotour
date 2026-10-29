"use client";

import { useState } from "react";
import api from "@/lib/api";
import { splitPrice } from "@/lib/price";

type Tab = "hotels" | "tours" | "transport";

interface Listing {
  id: string;
  name: string;
  description: string;
  category: string;
  price: number;
  images: string[];
  averageRating: number;
  provider: { businessName: string };
  guideInfo?: { name: string; languages: string[]; experience: string };
  availableDates: Array<{ date: string; capacity: number; booked: number }>;
}

interface BookingState {
  listing: Listing | null;
  startDate: string;
  endDate: string;
  guestCount: string;
  loading: boolean;
  error: string;
  success: boolean;
}

export default function SearchPage() {
  const [tab, setTab] = useState<Tab>("hotels");
  const [results, setResults] = useState<Listing[]>([]);
  const [searching, setSearching] = useState(false);

  // Hotel filters
  const [hotelFilters, setHotelFilters] = useState({ destination: "", checkIn: "", checkOut: "", guests: "1", priceMax: "" });
  // Tour filters
  const [tourFilters, setTourFilters] = useState({ destination: "", date: "", budgetMax: "" });
  // Transport filters
  const [transportFilters, setTransportFilters] = useState({ origin: "", destination: "", date: "" });

  const [booking, setBooking] = useState<BookingState>({
    listing: null, startDate: "", endDate: "", guestCount: "1",
    loading: false, error: "", success: false,
  });

  async function searchHotels(e: React.FormEvent) {
    e.preventDefault();
    setSearching(true);
    try {
      const params = new URLSearchParams();
      Object.entries(hotelFilters).forEach(([k, v]) => { if (v) params.set(k, v); });
      const res = await api.get(`/search/accommodations?${params}`);
      setResults(res.data.data as Listing[]);
    } catch { setResults([]); } finally { setSearching(false); }
  }

  async function searchTours(e: React.FormEvent) {
    e.preventDefault();
    setSearching(true);
    try {
      const params = new URLSearchParams();
      Object.entries(tourFilters).forEach(([k, v]) => { if (v) params.set(k, v); });
      const res = await api.get(`/search/tours?${params}`);
      setResults(res.data.data as Listing[]);
    } catch { setResults([]); } finally { setSearching(false); }
  }

  async function searchTransport(e: React.FormEvent) {
    e.preventDefault();
    setSearching(true);
    try {
      const params = new URLSearchParams();
      Object.entries(transportFilters).forEach(([k, v]) => { if (v) params.set(k, v); });
      const res = await api.get(`/search/transportation?${params}`);
      setResults(res.data.data as Listing[]);
    } catch { setResults([]); } finally { setSearching(false); }
  }

  async function confirmBooking() {
    setBooking((b) => ({ ...b, loading: true, error: "" }));
    try {
      await api.post("/bookings", {
        listingId: booking.listing!.id,
        startDate: new Date(booking.startDate).toISOString(),
        endDate: new Date(booking.endDate).toISOString(),
        guestCount: parseInt(booking.guestCount),
      });
      setBooking((b) => ({ ...b, success: true, loading: false }));
    } catch (err: unknown) {
      setBooking((b) => ({
        ...b,
        loading: false,
        error: (err as { response?: { data?: { error?: { message?: string } } } })
          ?.response?.data?.error?.message ?? "Booking failed.",
      }));
    }
  }

  const TAB_LABELS: Record<Tab, string> = { hotels: "🏨 Hotels", tours: "🎒 Tours", transport: "🚌 Transport" };

  return (
    <div className="p-6">
      <h1 className="mb-6 text-2xl font-bold text-gray-900">🔍 Search Services</h1>

      {/* Tabs */}
      <div className="mb-6 flex gap-2">
        {(["hotels", "tours", "transport"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => { setTab(t); setResults([]); }}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              tab === t ? "bg-primary-500 text-white" : "bg-white text-gray-600 hover:bg-gray-100"
            }`}
          >
            {TAB_LABELS[t]}
          </button>
        ))}
      </div>

      {/* Search forms */}
      {tab === "hotels" && (
        <form onSubmit={searchHotels} className="mb-6 grid gap-3 rounded-xl bg-white p-5 shadow-sm sm:grid-cols-3">
          {[
            { label: "Destination", key: "destination", type: "text" },
            { label: "Check-in", key: "checkIn", type: "date" },
            { label: "Check-out", key: "checkOut", type: "date" },
            { label: "Guests", key: "guests", type: "number" },
            { label: "Max Price (USD)", key: "priceMax", type: "number" },
          ].map(({ label, key, type }) => (
            <div key={key}>
              <label className="mb-1 block text-xs font-medium text-gray-600">{label}</label>
              <input
                type={type}
                value={hotelFilters[key as keyof typeof hotelFilters]}
                onChange={(e) => setHotelFilters((f) => ({ ...f, [key]: e.target.value }))}
                className="w-full rounded border border-gray-300 px-3 py-1.5 text-sm focus:border-primary-500 focus:outline-none"
              />
            </div>
          ))}
          <div className="flex items-end">
            <button type="submit" className="w-full rounded-lg bg-primary-500 py-1.5 text-sm font-semibold text-white hover:bg-primary-600">
              Search
            </button>
          </div>
        </form>
      )}

      {tab === "tours" && (
        <form onSubmit={searchTours} className="mb-6 grid gap-3 rounded-xl bg-white p-5 shadow-sm sm:grid-cols-3">
          {[
            { label: "Destination", key: "destination", type: "text" },
            { label: "Date", key: "date", type: "date" },
            { label: "Max Budget (USD)", key: "budgetMax", type: "number" },
          ].map(({ label, key, type }) => (
            <div key={key}>
              <label className="mb-1 block text-xs font-medium text-gray-600">{label}</label>
              <input
                type={type}
                value={tourFilters[key as keyof typeof tourFilters]}
                onChange={(e) => setTourFilters((f) => ({ ...f, [key]: e.target.value }))}
                className="w-full rounded border border-gray-300 px-3 py-1.5 text-sm focus:border-primary-500 focus:outline-none"
              />
            </div>
          ))}
          <div className="flex items-end">
            <button type="submit" className="w-full rounded-lg bg-primary-500 py-1.5 text-sm font-semibold text-white hover:bg-primary-600">
              Search
            </button>
          </div>
        </form>
      )}

      {tab === "transport" && (
        <form onSubmit={searchTransport} className="mb-6 grid gap-3 rounded-xl bg-white p-5 shadow-sm sm:grid-cols-3">
          {[
            { label: "Origin", key: "origin", type: "text" },
            { label: "Destination", key: "destination", type: "text" },
            { label: "Date", key: "date", type: "date" },
          ].map(({ label, key, type }) => (
            <div key={key}>
              <label className="mb-1 block text-xs font-medium text-gray-600">{label}</label>
              <input
                type={type}
                value={transportFilters[key as keyof typeof transportFilters]}
                onChange={(e) => setTransportFilters((f) => ({ ...f, [key]: e.target.value }))}
                className="w-full rounded border border-gray-300 px-3 py-1.5 text-sm focus:border-primary-500 focus:outline-none"
              />
            </div>
          ))}
          <div className="flex items-end">
            <button type="submit" className="w-full rounded-lg bg-primary-500 py-1.5 text-sm font-semibold text-white hover:bg-primary-600">
              Search
            </button>
          </div>
        </form>
      )}

      {/* Results */}
      {searching && (
        <div className="flex justify-center py-8">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary-300 border-t-primary-600" />
        </div>
      )}

      {!searching && results.length === 0 && (
        <p className="py-8 text-center text-gray-400">Search above to see results.</p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {results.map((listing) => (
          <div key={listing.id} className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
            <div className="mb-3 h-32 overflow-hidden rounded-lg bg-gray-100">
              {listing.images[0] ? (
                <img src={listing.images[0]} alt={listing.name} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center text-3xl">
                  {tab === "hotels" ? "🏨" : tab === "tours" ? "🎒" : "🚌"}
                </div>
              )}
            </div>
            <h2 className="font-semibold text-gray-800">{listing.name}</h2>
            <p className="mt-1 text-sm text-gray-500 line-clamp-2">{listing.description}</p>
            <p className="mt-2 text-sm text-gray-400">by {listing.provider.businessName}</p>
            {listing.guideInfo && (
              <p className="mt-1 text-xs text-gray-400">
                Guide: {listing.guideInfo.name} · {listing.guideInfo.languages.join(", ")}
              </p>
            )}
            <div className="mt-3 flex items-center justify-between">
              <div>
                <span className="font-bold text-primary-600">{splitPrice(listing.price).usd}</span>
                <span className="block text-xs text-gray-400">{splitPrice(listing.price).etb}</span>
              </div>
              <div className="flex items-center gap-1 text-sm text-gray-500">
                <span className="text-yellow-400">★</span>
                {listing.averageRating.toFixed(1)}
              </div>
            </div>
            <button
              onClick={() =>
                setBooking((b) => ({
                  ...b, listing, success: false, error: "",
                  startDate: "", endDate: "", guestCount: "1",
                }))
              }
              className="mt-3 w-full rounded-lg bg-primary-500 py-1.5 text-sm font-semibold text-white hover:bg-primary-600"
            >
              Book Now
            </button>
          </div>
        ))}
      </div>

      {/* Booking modal */}
      {booking.listing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="mb-4 text-lg font-bold text-gray-900">
              Book: {booking.listing.name}
            </h2>

            {booking.success ? (
              <div className="text-center">
                <p className="text-4xl">✅</p>
                <p className="mt-2 font-medium text-gray-700">Booking request sent!</p>
                <p className="mt-1 text-sm text-gray-500">The provider will confirm shortly.</p>
                <button
                  onClick={() => setBooking((b) => ({ ...b, listing: null, success: false }))}
                  className="mt-4 rounded-lg bg-primary-500 px-6 py-2 text-white hover:bg-primary-600"
                >
                  Done
                </button>
              </div>
            ) : (
              <>
                <div className="space-y-3">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">Start Date</label>
                    <input
                      type="date"
                      value={booking.startDate}
                      onChange={(e) => setBooking((b) => ({ ...b, startDate: e.target.value }))}
                      className="w-full rounded border border-gray-300 px-3 py-2 focus:border-primary-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">End Date</label>
                    <input
                      type="date"
                      value={booking.endDate}
                      onChange={(e) => setBooking((b) => ({ ...b, endDate: e.target.value }))}
                      className="w-full rounded border border-gray-300 px-3 py-2 focus:border-primary-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">Guests</label>
                    <input
                      type="number" min="1"
                      value={booking.guestCount}
                      onChange={(e) => setBooking((b) => ({ ...b, guestCount: e.target.value }))}
                      className="w-full rounded border border-gray-300 px-3 py-2 focus:border-primary-500 focus:outline-none"
                    />
                  </div>
                  {booking.error && (
                    <p className="rounded bg-red-50 px-3 py-2 text-sm text-red-600">{booking.error}</p>
                  )}
                </div>
                <div className="mt-4 flex gap-3">
                  <button
                    onClick={confirmBooking}
                    disabled={booking.loading}
                    className="flex-1 rounded-lg bg-primary-500 py-2 font-semibold text-white hover:bg-primary-600 disabled:opacity-60"
                  >
                    {booking.loading ? "Booking…" : "Confirm"}
                  </button>
                  <button
                    onClick={() => setBooking((b) => ({ ...b, listing: null }))}
                    className="flex-1 rounded-lg border border-gray-300 py-2 text-gray-600 hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
