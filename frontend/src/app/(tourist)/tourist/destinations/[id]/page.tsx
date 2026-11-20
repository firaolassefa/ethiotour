"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import api from "@/lib/api";
import { splitPrice } from "@/lib/price";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Destination {
  id: string; name: string; description: string; category: string;
  region: string; latitude: number; longitude: number;
  images: string[]; activities: string[];
  averageRating: number; reviewCount: number;
  emergencyContacts: Array<{ name: string; phone: string }>;
}
interface Review {
  id: string; rating: number; text: string; sentiment: string;
  createdAt: string; tourist?: { name: string } | null;
}
interface Weather {
  description: string; temperature: number; humidity: number;
  windSpeed: number; icon: string;
}
interface Listing {
  id: string; name: string; description: string; category: string;
  price: number; images: string[]; amenities: string[];
  averageRating: number; reviewCount: number;
  guideInfo?: { name: string; languages: string[]; experience: string; contact: string };
  availableDates: Array<{ date: string; capacity: number; booked: number }>;
  provider: { businessName: string; contactPhone: string; contactEmail: string };
}

// Hotel group — listings that share the same hotel name (before the " — ")
interface HotelGroup {
  hotelName: string;
  rooms: Listing[];
  coverImage: string;
  minPrice: number;
  maxPrice: number;
  avgRating: number;
  provider: string;
}

function groupHotels(listings: Listing[]): HotelGroup[] {
  const map = new Map<string, Listing[]>();
  for (const l of listings) {
    // Extract hotel name: "Sheraton Addis — VIP Room" → "Sheraton Addis"
    const hotelName = l.name.includes(" — ") ? l.name.split(" — ")[0]!.trim() : l.name;
    if (!map.has(hotelName)) map.set(hotelName, []);
    map.get(hotelName)!.push(l);
  }
  return Array.from(map.entries()).map(([hotelName, rooms]) => ({
    hotelName,
    rooms,
    coverImage: rooms[0]?.images[0] ?? "",
    minPrice: Math.min(...rooms.map(r => r.price)),
    maxPrice: Math.max(...rooms.map(r => r.price)),
    avgRating: rooms.reduce((s, r) => s + r.averageRating, 0) / rooms.length,
    provider: rooms[0]?.provider.businessName ?? "",
  }));
}
interface TourGuide {
  id: string; name: string; languages: string[]; specialties: string[];
  experience: string; bio?: string; photoUrl?: string; phone?: string; email?: string;
  provider: { businessName: string };
  tourListings: Array<{ id: string; name: string; price: number; availableDates: unknown[] }>;
}

const CATEGORY_FALLBACK: Record<string, string> = {
  "Cultural & Historical": "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6e/Lalibela_Ethiopia.jpg/1200px-Lalibela_Ethiopia.jpg",
  "Nature & Wildlife": "https://upload.wikimedia.org/wikipedia/commons/thumb/3/3a/Simien_mountains_Gelada.jpg/1200px-Simien_mountains_Gelada.jpg",
  "Adventure & Geology": "https://upload.wikimedia.org/wikipedia/commons/thumb/1/13/Erta_Ale_Lava_Lake.jpg/1200px-Erta_Ale_Lava_Lake.jpg",
  "Cultural & Tribal": "https://upload.wikimedia.org/wikipedia/commons/thumb/5/5b/Mursi_women_Omo_Valley.jpg/800px-Mursi_women_Omo_Valley.jpg",
};
const SENTIMENT_COLORS: Record<string, string> = {
  POSITIVE: "bg-green-100 text-green-700",
  NEGATIVE: "bg-red-100 text-red-700",
  NEUTRAL: "bg-gray-100 text-gray-600",
};

function responseData(r: unknown): unknown {
  if (!r || typeof r !== "object") return undefined;
  const b = (r as { data?: unknown }).data;
  if (!b || typeof b !== "object") return undefined;
  return (b as { data?: unknown }).data;
}
function responseArray<T>(r: unknown): T[] {
  const d = responseData(r);
  if (Array.isArray(d)) return d as T[];
  return [];
}
function normalizeDestination(value: unknown): Destination | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Record<string, unknown>;
  if (typeof item.id !== "string" || typeof item.name !== "string") return null;
  const contacts = Array.isArray(item.emergencyContacts)
    ? item.emergencyContacts.filter((c): c is { name: string; phone: string } =>
        Boolean(c) && typeof c === "object" &&
        typeof (c as { name?: unknown }).name === "string" &&
        typeof (c as { phone?: unknown }).phone === "string")
    : [];
  return {
    id: item.id, name: item.name,
    description: typeof item.description === "string" ? item.description : "",
    category: typeof item.category === "string" ? item.category : "Other",
    region: typeof item.region === "string" ? item.region : "Ethiopia",
    latitude: Number.isFinite(Number(item.latitude)) ? Number(item.latitude) : 0,
    longitude: Number.isFinite(Number(item.longitude)) ? Number(item.longitude) : 0,
    images: Array.isArray(item.images) ? item.images.filter((x): x is string => typeof x === "string" && x.length > 0) : [],
    activities: Array.isArray(item.activities) ? item.activities.filter((x): x is string => typeof x === "string") : [],
    averageRating: Number.isFinite(Number(item.averageRating)) ? Number(item.averageRating) : 0,
    reviewCount: Number.isFinite(Number(item.reviewCount)) ? Number(item.reviewCount) : 0,
    emergencyContacts: contacts,
  };
}

// ─── Booking success screen (shared) ──────────────────────────────────────────
function BookingSuccess({ listingName, onClose }: { listingName: string; onClose: () => void }) {
  return (
    <div className="p-6 text-center">
      <div className="text-5xl mb-3">✅</div>
      <h3 className="text-xl font-bold text-gray-900 mb-2">Booking Submitted!</h3>
      <p className="text-gray-500 text-sm mb-1">
        <span className="font-semibold text-gray-700">{listingName}</span>
      </p>
      <p className="text-gray-400 text-sm mb-6">
        The provider will confirm your booking shortly.<br />
        Check <strong>My Bookings</strong> for updates.
      </p>
      <button onClick={onClose}
        className="rounded-xl bg-primary-500 px-8 py-2.5 text-sm font-bold text-white hover:bg-primary-600">
        Done
      </button>
    </div>
  );
}

// ─── 🏨 HOTEL BOOKING MODAL ───────────────────────────────────────────────────
function HotelBookingModal({ listing, onClose }: { listing: Listing; onClose: () => void }) {
  const today = new Date().toISOString().split("T")[0]!;
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [guests, setGuests] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const img = listing.images[0];

  const nights = checkIn && checkOut
    ? Math.max(0, Math.round((new Date(checkOut).getTime() - new Date(checkIn).getTime()) / 86400000))
    : 0;
  const total = nights * guests * listing.price;

  async function handleBook() {
    if (!checkIn || !checkOut) { setError("Please select both check-in and check-out dates."); return; }
    if (new Date(checkOut) <= new Date(checkIn)) { setError("Check-out must be after check-in."); return; }
    setLoading(true); setError("");
    try {
      await api.post("/bookings", {
        listingId: listing.id,
        startDate: new Date(checkIn).toISOString(),
        endDate: new Date(checkOut).toISOString(),
        guestCount: guests,
      });
      setSuccess(true);
    } catch (err: unknown) {
      setError((err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message ?? "Booking failed. Please try again.");
    } finally { setLoading(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto">
        {success ? <BookingSuccess listingName={listing.name} onClose={onClose} /> : (
          <>
            {/* Header with image */}
            <div className="relative h-36 flex-shrink-0">
              {img ? <img src={img} alt={listing.name} className="h-full w-full object-cover" /> :
                <div className="h-full w-full bg-blue-100 flex items-center justify-center text-5xl">🏨</div>}
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
              <button onClick={onClose} className="absolute top-3 right-3 h-8 w-8 rounded-full bg-black/40 text-white flex items-center justify-center hover:bg-black/60 text-sm font-bold">✕</button>
              <div className="absolute bottom-3 left-4">
                <span className="text-xs font-semibold text-white/80 uppercase tracking-wider">🏨 Hotel</span>
                <h2 className="text-lg font-bold text-white leading-tight">{listing.name}</h2>
                <p className="text-xs text-white/70">{listing.provider.businessName}</p>
              </div>
            </div>

            <div className="p-5">
              {/* Rating + room type + amenities */}
              <div className="mb-4 flex flex-wrap items-center gap-2">
                {listing.averageRating > 0 && (
                  <span className="flex items-center gap-1 text-sm font-semibold text-amber-500">
                    ★ {listing.averageRating.toFixed(1)}
                    <span className="text-xs text-gray-400 font-normal">({listing.reviewCount} reviews)</span>
                  </span>
                )}
                {/* Room type badge — extracted from listing name */}
                {(() => {
                  const name = listing.name.toLowerCase();
                  const type = name.includes("suite") ? { label: "Suite", color: "bg-purple-100 text-purple-700" }
                    : name.includes("vip") ? { label: "VIP Room", color: "bg-amber-100 text-amber-700" }
                    : name.includes("family") ? { label: "Family Room", color: "bg-green-100 text-green-700" }
                    : name.includes("villa") ? { label: "Deluxe Villa", color: "bg-rose-100 text-rose-700" }
                    : name.includes("penthouse") ? { label: "Penthouse", color: "bg-purple-100 text-purple-700" }
                    : name.includes("business") ? { label: "Business Class", color: "bg-blue-100 text-blue-700" }
                    : name.includes("cottage") ? { label: "Garden Cottage", color: "bg-green-100 text-green-700" }
                    : name.includes("bungalow") ? { label: "Family Bungalow", color: "bg-green-100 text-green-700" }
                    : { label: "Standard Room", color: "bg-gray-100 text-gray-600" };
                  return <span className={`rounded-full px-3 py-1 text-xs font-bold ${type.color}`}>🛏️ {type.label}</span>;
                })()}
                <div className="flex flex-wrap gap-1">
                  {listing.amenities.slice(0, 3).map(a => (
                    <span key={a} className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-500">{a}</span>
                  ))}
                </div>
              </div>

              {/* Check-in / Check-out */}
              <div className="grid grid-cols-2 gap-3 mb-3">
                <div className="rounded-xl border-2 border-gray-200 p-3 hover:border-primary-400 transition">
                  <label className="block text-xs font-bold text-gray-400 uppercase tracking-wide mb-1">Check-in</label>
                  <input type="date" value={checkIn} min={today}
                    onChange={e => { setCheckIn(e.target.value); if (checkOut && e.target.value >= checkOut) setCheckOut(""); }}
                    className="w-full text-sm font-semibold text-gray-800 focus:outline-none bg-transparent" />
                </div>
                <div className="rounded-xl border-2 border-gray-200 p-3 hover:border-primary-400 transition">
                  <label className="block text-xs font-bold text-gray-400 uppercase tracking-wide mb-1">Check-out</label>
                  <input type="date" value={checkOut} min={checkIn || today}
                    onChange={e => setCheckOut(e.target.value)}
                    className="w-full text-sm font-semibold text-gray-800 focus:outline-none bg-transparent" />
                </div>
              </div>

              {/* Guests */}
              <div className="mb-4 rounded-xl border-2 border-gray-200 p-3 flex items-center justify-between hover:border-primary-400 transition">
                <div>
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-wide">Guests</p>
                  <p className="text-sm text-gray-500">{guests === 1 ? "1 guest" : `${guests} guests`}</p>
                </div>
                <div className="flex items-center gap-3">
                  <button onClick={() => setGuests(g => Math.max(1, g - 1))}
                    className="h-9 w-9 rounded-full border-2 border-gray-300 font-bold text-lg hover:border-primary-400 hover:text-primary-600 flex items-center justify-center">−</button>
                  <span className="text-lg font-bold text-gray-800 w-5 text-center">{guests}</span>
                  <button onClick={() => setGuests(g => Math.min(20, g + 1))}
                    className="h-9 w-9 rounded-full border-2 border-gray-300 font-bold text-lg hover:border-primary-400 hover:text-primary-600 flex items-center justify-center">+</button>
                </div>
              </div>

              {/* Price breakdown */}
              {nights > 0 ? (
                <div className="mb-4 rounded-xl bg-primary-50 p-3 border border-primary-100">
                  <div className="flex justify-between text-sm text-gray-600 mb-1">
                    <span>{splitPrice(listing.price).etb} × {guests} guest{guests > 1 ? "s" : ""} × {nights} night{nights > 1 ? "s" : ""}</span>
                  </div>
                  <div className="flex justify-between font-bold text-base">
                    <span className="text-gray-700">Total</span>
                    <span className="text-primary-600">{splitPrice(total).etb}</span>
                  </div>
                </div>
              ) : (
                <div className="mb-4 rounded-xl bg-gray-50 p-3 text-center text-sm text-gray-400">
                  Select dates to see the total price
                </div>
              )}

              {error && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}

              <button onClick={() => void handleBook()} disabled={loading || !checkIn || !checkOut}
                className="w-full rounded-xl bg-primary-500 py-3 text-sm font-bold text-white hover:bg-primary-600 disabled:opacity-50 transition">
                {loading ? "Submitting…" : "Reserve Hotel"}
              </button>
              <p className="mt-2 text-center text-xs text-gray-400">Provider will confirm your booking · No charge until confirmed</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ─── 🎒 TOUR BOOKING MODAL ────────────────────────────────────────────────────
function TourBookingModal({ listing, onClose }: { listing: Listing; onClose: () => void }) {
  const today = new Date().toISOString().split("T")[0]!;
  const [startDate, setStartDate] = useState("");
  const [guests, setGuests] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const img = listing.images[0];

  // For tour, endDate = startDate (single day) unless it has duration in name
  const total = guests * listing.price;

  async function handleBook() {
    if (!startDate) { setError("Please select a start date."); return; }
    setLoading(true); setError("");
    try {
      const end = new Date(startDate);
      end.setDate(end.getDate() + 1);
      await api.post("/bookings", {
        listingId: listing.id,
        startDate: new Date(startDate).toISOString(),
        endDate: end.toISOString(),
        guestCount: guests,
      });
      setSuccess(true);
    } catch (err: unknown) {
      setError((err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message ?? "Booking failed. Please try again.");
    } finally { setLoading(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto">
        {success ? <BookingSuccess listingName={listing.name} onClose={onClose} /> : (
          <>
            {/* Header */}
            <div className="relative h-36 flex-shrink-0">
              {img ? <img src={img} alt={listing.name} className="h-full w-full object-cover" /> :
                <div className="h-full w-full bg-amber-100 flex items-center justify-center text-5xl">🎒</div>}
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
              <button onClick={onClose} className="absolute top-3 right-3 h-8 w-8 rounded-full bg-black/40 text-white flex items-center justify-center hover:bg-black/60 text-sm font-bold">✕</button>
              <div className="absolute bottom-3 left-4">
                <span className="text-xs font-semibold text-white/80 uppercase tracking-wider">🎒 Tour Package</span>
                <h2 className="text-lg font-bold text-white leading-tight">{listing.name}</h2>
                <p className="text-xs text-white/70">{listing.provider.businessName}</p>
              </div>
            </div>

            <div className="p-5">
              {/* Guide info if available */}
              {listing.guideInfo && (
                <div className="mb-4 flex items-center gap-3 rounded-xl bg-secondary-50 p-3">
                  <span className="text-2xl">🧭</span>
                  <div>
                    <p className="text-sm font-semibold text-gray-700">Guide: {listing.guideInfo.name}</p>
                    <p className="text-xs text-gray-400">{listing.guideInfo.languages?.join(", ")} · {listing.guideInfo.experience}</p>
                  </div>
                </div>
              )}

              {/* Description */}
              <p className="text-xs text-gray-500 mb-4 line-clamp-2">{listing.description}</p>

              {/* Start date */}
              <div className="mb-3 rounded-xl border-2 border-gray-200 p-3 hover:border-primary-400 transition">
                <label className="block text-xs font-bold text-gray-400 uppercase tracking-wide mb-1">Tour Start Date</label>
                <input type="date" value={startDate} min={today}
                  onChange={e => setStartDate(e.target.value)}
                  className="w-full text-sm font-semibold text-gray-800 focus:outline-none bg-transparent" />
              </div>

              {/* Group size */}
              <div className="mb-4 rounded-xl border-2 border-gray-200 p-3 flex items-center justify-between hover:border-primary-400 transition">
                <div>
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-wide">Group Size</p>
                  <p className="text-sm text-gray-500">{guests === 1 ? "1 person" : `${guests} people`}</p>
                </div>
                <div className="flex items-center gap-3">
                  <button onClick={() => setGuests(g => Math.max(1, g - 1))}
                    className="h-9 w-9 rounded-full border-2 border-gray-300 font-bold text-lg hover:border-primary-400 hover:text-primary-600 flex items-center justify-center">−</button>
                  <span className="text-lg font-bold text-gray-800 w-5 text-center">{guests}</span>
                  <button onClick={() => setGuests(g => Math.min(20, g + 1))}
                    className="h-9 w-9 rounded-full border-2 border-gray-300 font-bold text-lg hover:border-primary-400 hover:text-primary-600 flex items-center justify-center">+</button>
                </div>
              </div>

              {/* Price */}
              <div className="mb-4 rounded-xl bg-amber-50 p-3 border border-amber-100">
                <div className="flex justify-between text-sm text-gray-600 mb-1">
                  <span>{splitPrice(listing.price).etb} × {guests} person{guests > 1 ? "s" : ""}</span>
                </div>
                <div className="flex justify-between font-bold text-base">
                  <span className="text-gray-700">Total</span>
                  <span className="text-amber-600">{splitPrice(total).etb}</span>
                </div>
              </div>

              {error && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}

              <button onClick={() => void handleBook()} disabled={loading || !startDate}
                className="w-full rounded-xl bg-amber-500 py-3 text-sm font-bold text-white hover:bg-amber-600 disabled:opacity-50 transition">
                {loading ? "Submitting…" : "Book Tour Package"}
              </button>
              <p className="mt-2 text-center text-xs text-gray-400">Provider will confirm your booking · No charge until confirmed</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ─── 🧭 GUIDE BOOKING MODAL ───────────────────────────────────────────────────
function GuideBookingModal({ guide, onClose }: { guide: TourGuide; onClose: () => void }) {
  const today = new Date().toISOString().split("T")[0]!;
  const [selectedTour, setSelectedTour] = useState(guide.tourListings[0] ?? null);
  const [tourDate, setTourDate] = useState("");
  const [guests, setGuests] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const total = selectedTour ? guests * selectedTour.price : 0;

  async function handleBook() {
    if (!selectedTour) { setError("Please select a tour."); return; }
    if (!tourDate) { setError("Please select a date."); return; }
    setLoading(true); setError("");
    try {
      const end = new Date(tourDate);
      end.setDate(end.getDate() + 1);
      await api.post("/bookings", {
        listingId: selectedTour.id,
        startDate: new Date(tourDate).toISOString(),
        endDate: end.toISOString(),
        guestCount: guests,
      });
      setSuccess(true);
    } catch (err: unknown) {
      setError((err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message ?? "Booking failed. Please try again.");
    } finally { setLoading(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto">
        {success ? <BookingSuccess listingName={`${guide.name}${selectedTour ? ` — ${selectedTour.name}` : ""}`} onClose={onClose} /> : (
          <>
            {/* Guide header — with correct relative positioning for close button */}
            <div className="relative bg-gradient-to-r from-green-700 to-green-500 p-5">
              <button onClick={onClose}
                className="absolute top-3 right-3 h-8 w-8 rounded-full bg-black/20 text-white flex items-center justify-center hover:bg-black/40 text-sm font-bold">✕</button>
              <div className="flex items-center gap-4 pr-10">
                {guide.photoUrl ? (
                  <img src={guide.photoUrl} alt={guide.name} className="h-16 w-16 rounded-full object-cover border-2 border-white flex-shrink-0" />
                ) : (
                  <div className="h-16 w-16 rounded-full bg-white/20 flex items-center justify-center text-3xl flex-shrink-0">🧭</div>
                )}
                <div className="min-w-0">
                  <span className="text-xs font-semibold text-white/80 uppercase tracking-wider">🧭 Tour Guide</span>
                  <h2 className="text-xl font-bold text-white truncate">{guide.name}</h2>
                  <p className="text-xs text-white/80 truncate">{guide.provider.businessName} · {guide.experience}</p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {guide.languages.map(l => (
                      <span key={l} className="rounded-full bg-white/20 px-2 py-0.5 text-xs text-white">🌐 {l}</span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="p-5">
              {/* Specialties */}
              {guide.specialties.length > 0 && (
                <div className="mb-4 flex flex-wrap gap-2">
                  {guide.specialties.map(s => (
                    <span key={s} className="rounded-full bg-green-50 border border-green-200 px-3 py-1 text-xs text-green-700 font-medium">{s}</span>
                  ))}
                </div>
              )}

              {/* Bio */}
              {guide.bio && (
                <p className="mb-4 text-xs text-gray-500 leading-relaxed">{guide.bio}</p>
              )}

              {/* Select tour (if multiple) */}
              {guide.tourListings.length > 1 && (
                <div className="mb-4">
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Select Tour Package</p>
                  <div className="space-y-2">
                    {guide.tourListings.map(t => (
                      <button key={t.id} onClick={() => setSelectedTour(t)}
                        className={`w-full rounded-xl border-2 p-3 text-left transition flex items-center justify-between gap-2 ${selectedTour?.id === t.id ? "border-green-500 bg-green-50" : "border-gray-200 hover:border-green-300"}`}>
                        <div className="flex items-center gap-2 min-w-0">
                          {selectedTour?.id === t.id && <span className="text-green-500 flex-shrink-0">✓</span>}
                          <span className="text-sm font-semibold text-gray-800 truncate">🎒 {t.name}</span>
                        </div>
                        <span className="text-sm font-bold text-green-600 flex-shrink-0">{splitPrice(t.price).etb}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Single tour label */}
              {guide.tourListings.length === 1 && selectedTour && (
                <div className="mb-4 rounded-xl bg-green-50 border border-green-200 p-3 flex items-center gap-2">
                  <span className="text-green-500">🎒</span>
                  <p className="text-sm text-green-700 font-semibold">{selectedTour.name}</p>
                </div>
              )}

              {/* No tours */}
              {guide.tourListings.length === 0 && (
                <div className="mb-4 rounded-xl bg-gray-50 p-4 text-center text-sm text-gray-400">
                  This guide has no tour packages yet.
                </div>
              )}

              {/* Date */}
              <div className="mb-3 rounded-xl border-2 border-gray-200 p-3 hover:border-green-400 transition">
                <label className="block text-xs font-bold text-gray-400 uppercase tracking-wide mb-1">Tour Date</label>
                <input type="date" value={tourDate} min={today}
                  onChange={e => setTourDate(e.target.value)}
                  className="w-full text-sm font-semibold text-gray-800 focus:outline-none bg-transparent" />
              </div>

              {/* Group size */}
              <div className="mb-4 rounded-xl border-2 border-gray-200 p-3 flex items-center justify-between hover:border-green-400 transition">
                <div>
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-wide">Group Size</p>
                  <p className="text-sm text-gray-500">{guests === 1 ? "1 person" : `${guests} people`}</p>
                </div>
                <div className="flex items-center gap-3">
                  <button onClick={() => setGuests(g => Math.max(1, g - 1))}
                    className="h-9 w-9 rounded-full border-2 border-gray-300 font-bold text-lg hover:border-green-400 hover:text-green-600 flex items-center justify-center">−</button>
                  <span className="text-lg font-bold text-gray-800 w-5 text-center">{guests}</span>
                  <button onClick={() => setGuests(g => Math.min(20, g + 1))}
                    className="h-9 w-9 rounded-full border-2 border-gray-300 font-bold text-lg hover:border-green-400 hover:text-green-600 flex items-center justify-center">+</button>
                </div>
              </div>

              {/* Price breakdown */}
              {selectedTour && (
                <div className="mb-4 rounded-xl bg-green-50 p-3 border border-green-100">
                  <div className="flex justify-between text-sm text-gray-600 mb-1">
                    <span>{splitPrice(selectedTour.price).etb} × {guests} person{guests > 1 ? "s" : ""}</span>
                  </div>
                  <div className="flex justify-between font-bold text-base">
                    <span className="text-gray-700">Total</span>
                    <span className="text-green-600">{splitPrice(total).etb}</span>
                  </div>
                </div>
              )}

              {/* Guide contact */}
              {guide.phone && (
                <div className="mb-3 text-xs text-gray-400 text-center">
                  Questions? <a href={`tel:${guide.phone}`} className="text-green-600 font-semibold hover:underline">📞 Call {guide.name}</a>
                </div>
              )}

              {error && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}

              <button onClick={() => void handleBook()} disabled={loading || !selectedTour || !tourDate}
                className="w-full rounded-xl bg-green-600 py-3 text-sm font-bold text-white hover:bg-green-700 disabled:opacity-50 transition">
                {loading ? "Submitting…" : "Book This Guide"}
              </button>
              <p className="mt-2 text-center text-xs text-gray-400">Provider will confirm · No charge until confirmed</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function DestinationDetailPage() {
  const { id } = useParams<{ id: string }>();

  const [dest, setDest] = useState<Destination | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [weather, setWeather] = useState<Weather | null>(null);
  const [hotels, setHotels] = useState<Listing[]>([]);
  const [tours, setTours] = useState<Listing[]>([]);
  const [guides, setGuides] = useState<TourGuide[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [sectionWarnings, setSectionWarnings] = useState<string[]>([]);
  const [reloadKey, setReloadKey] = useState(0);
  const [activeImage, setActiveImage] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [activeTab, setActiveTab] = useState<"hotels" | "tours" | "guides" | "reviews">("hotels");

  // 3 separate booking modal states
  const [hotelModal, setHotelModal] = useState<Listing | null>(null);
  const [tourModal, setTourModal] = useState<Listing | null>(null);
  const [guideModal, setGuideModal] = useState<TourGuide | null>(null);
  // Room picker — shown when tourist clicks a hotel group card
  const [roomPicker, setRoomPicker] = useState<HotelGroup | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true); setLoadError(""); setSectionWarnings([]);
    setDest(null); setReviews([]); setWeather(null);
    setHotels([]); setTours([]); setGuides([]);
    setSaved(false); setSaveError(""); setActiveImage(0);

    void (async () => {
      try {
        const destRes = await api.get(`/destinations/${encodeURIComponent(id)}`);
        const destination = normalizeDestination(responseData(destRes));
        if (!destination) throw new Error("Destination not found.");
        if (!active) return;
        setDest(destination);
        setLoading(false);
      } catch (cause) {
        if (!active) return;
        const status = (cause as { response?: { status?: number } })?.response?.status;
        setLoadError(status === 404
          ? "This destination was not found or is no longer published."
          : "The destination could not be loaded. Check the backend connection and try again.");
        setLoading(false); return;
      }

      const [reviewsR, listingsR, guidesR, weatherR] = await Promise.allSettled([
        api.get(`/destinations/${encodeURIComponent(id)}/reviews`),
        api.get(`/destinations/${encodeURIComponent(id)}/listings`),
        api.get(`/destinations/${encodeURIComponent(id)}/guides`),
        api.get(`/destinations/${encodeURIComponent(id)}/weather`),
      ]);
      if (!active) return;

      const warnings: string[] = [];
      if (reviewsR.status === "fulfilled") setReviews(responseArray<Review>(reviewsR.value));
      else warnings.push("reviews");

      if (listingsR.status === "fulfilled") {
        const all = responseArray<Listing>(listingsR.value);
        setHotels(all.filter(l => l.category === "ACCOMMODATION"));
        setTours(all.filter(l => l.category === "TOUR_PACKAGE"));
      } else warnings.push("hotels and tours");

      if (guidesR.status === "fulfilled") {
        const gs = responseArray<TourGuide>(guidesR.value);
        setGuides(gs.map(g => ({
          ...g,
          languages: Array.isArray(g.languages) ? g.languages : [],
          specialties: Array.isArray(g.specialties) ? g.specialties : [],
          tourListings: Array.isArray(g.tourListings) ? g.tourListings : [],
          provider: g.provider ?? { businessName: "Local guide" },
        })));
      } else warnings.push("guides");

      if (weatherR.status === "fulfilled") setWeather(responseData(weatherR.value) as Weather | null);
      else warnings.push("weather");

      setSectionWarnings(warnings);
    })();
    return () => { active = false; };
  }, [id, reloadKey]);

  async function handleSave() {
    setSaveError(""); setSaving(true);
    try { await api.post(`/tourist/saved-destinations/${id}`); setSaved(true); }
    catch { setSaveError("Could not save this destination."); }
    finally { setSaving(false); }
  }

  if (loading) return (
    <div className="flex h-64 items-center justify-center">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary-300 border-t-primary-600" />
    </div>
  );

  if (!dest) return (
    <section className="mx-auto my-12 max-w-xl rounded-2xl bg-white p-8 text-center shadow-sm" role="alert">
      <h1 className="text-xl font-bold text-gray-900">{loadError ? "We couldn't open this destination" : "Destination not found"}</h1>
      <p className="mt-2 text-sm text-gray-600">{loadError || "This destination may have been removed."}</p>
      <div className="mt-5 flex justify-center gap-3">
        <button onClick={() => setReloadKey(v => v + 1)}
          className="rounded-lg bg-primary-500 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-600">Try again</button>
        <Link href="/tourist/destinations"
          className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50">All destinations</Link>
      </div>
    </section>
  );

  const heroImage = dest.images[0] || CATEGORY_FALLBACK[dest.category] || CATEGORY_FALLBACK["Cultural & Historical"]!;
  const tabCounts = { hotels: hotels.length, tours: tours.length, guides: guides.length, reviews: reviews.length };

  return (
    <>
      {/* 3 separate professional modals */}
      {hotelModal && <HotelBookingModal listing={hotelModal} onClose={() => setHotelModal(null)} />}
      {tourModal && <TourBookingModal listing={tourModal} onClose={() => setTourModal(null)} />}
      {guideModal && <GuideBookingModal guide={guideModal} onClose={() => setGuideModal(null)} />}
      {roomPicker && (
        <RoomPickerModal
          group={roomPicker}
          onSelect={room => { setRoomPicker(null); setHotelModal(room); }}
          onClose={() => setRoomPicker(null)}
        />
      )}

      <div className="min-h-screen bg-gray-50">
        {/* Hero */}
        <div className="relative h-72 overflow-hidden md:h-96">
          <img src={dest.images[activeImage] || heroImage} alt={dest.name}
            className="h-full w-full object-cover"
            onError={e => { const img = e.currentTarget; if (!img.dataset.f) { img.dataset.f = "1"; img.src = heroImage; } else img.style.visibility = "hidden"; }} />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 p-6">
            <div className="flex items-end justify-between">
              <div>
                <h1 className="text-3xl font-extrabold text-white drop-shadow md:text-4xl">{dest.name}</h1>
                <p className="mt-1 text-white/80">{dest.region} · {dest.category}</p>
                <div className="mt-1 flex items-center gap-1">
                  <span className="text-yellow-400">★</span>
                  <span className="text-white font-medium">{dest.averageRating.toFixed(1)}</span>
                  <span className="text-white/60 text-sm">({dest.reviewCount} reviews)</span>
                </div>
              </div>
              <button onClick={handleSave} disabled={saving || saved}
                className="rounded-xl border border-white/40 bg-white/10 px-4 py-2 text-sm font-semibold text-white backdrop-blur-sm hover:bg-white/20 disabled:opacity-50">
                {saved ? "✓ Saved" : saving ? "…" : "💾 Save"}
              </button>
            </div>
          </div>
          {dest.images.length > 1 && (
            <div className="absolute bottom-0 right-0 flex gap-1 p-2">
              {dest.images.slice(0, 5).map((img, i) => (
                <button key={i} onClick={() => setActiveImage(i)}
                  className={`h-10 w-14 overflow-hidden rounded ${i === activeImage ? "ring-2 ring-white" : "opacity-70"}`}>
                  <img src={img} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="mx-auto max-w-5xl px-4 py-6">
          {saveError && <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{saveError}</p>}
          {sectionWarnings.length > 0 && (
            <div role="status" className="mb-4 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
              <span>Some details could not load: {sectionWarnings.join(", ")}.</span>
              <button onClick={() => setReloadKey(v => v + 1)} className="font-semibold underline">Reload details</button>
            </div>
          )}

          {/* About + Weather */}
          <div className="mb-5 grid gap-4 md:grid-cols-3">
            <div className="md:col-span-2 rounded-2xl bg-white p-5 shadow-sm">
              <h2 className="mb-2 font-semibold text-gray-800">About {dest.name}</h2>
              <p className="text-gray-600 leading-relaxed text-sm">{dest.description}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {dest.activities.map(a => (
                  <span key={a} className="rounded-full bg-secondary-100 px-3 py-1 text-xs text-secondary-700">{a}</span>
                ))}
              </div>
            </div>
            <div className="rounded-2xl bg-white p-5 shadow-sm">
              <h2 className="mb-3 font-semibold text-gray-800">⛅ Weather</h2>
              {weather ? (
                <div>
                  <p className="text-3xl font-bold text-gray-800">{weather.temperature}°C</p>
                  <p className="capitalize text-gray-500 text-sm mt-1">{weather.description}</p>
                  <p className="text-xs text-gray-400 mt-1">💧 {weather.humidity}% · 💨 {weather.windSpeed} m/s</p>
                </div>
              ) : <p className="text-sm text-gray-400">Unavailable</p>}
              <div className="mt-3 border-t pt-3">
                <a href={`https://www.google.com/maps?q=${dest.latitude},${dest.longitude}`}
                  target="_blank" rel="noopener noreferrer" className="text-xs text-primary-600 hover:underline">📍 Open in Google Maps →</a>
              </div>
            </div>
          </div>

          {/* Emergency */}
          {dest.emergencyContacts.length > 0 && (
            <div className="mb-5 rounded-2xl bg-red-50 p-4 shadow-sm">
              <h2 className="mb-2 text-sm font-semibold text-red-700">🆘 Emergency Contacts</h2>
              <div className="flex flex-wrap gap-4">
                {dest.emergencyContacts.map((c, i) => (
                  <div key={i} className="text-sm">
                    <span className="font-medium text-red-700">{c.name}:</span>{" "}
                    <a href={`tel:${c.phone}`} className="text-red-600 hover:underline">{c.phone}</a>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tabs */}
          <div className="mb-4 flex gap-1 overflow-x-auto rounded-2xl bg-white p-1 shadow-sm">
            {(["hotels", "tours", "guides", "reviews"] as const).map(tab => (
              <button key={tab} onClick={() => setActiveTab(tab)}
                className={`flex-1 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold capitalize transition ${activeTab === tab ? "bg-primary-500 text-white shadow-sm" : "text-gray-600 hover:bg-gray-50"}`}>
                {tab === "hotels" && "🏨 "}{tab === "tours" && "🎒 "}{tab === "guides" && "🧭 "}{tab === "reviews" && "⭐ "}
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
                {tabCounts[tab] > 0 && (
                  <span className={`ml-1 rounded-full px-1.5 py-0.5 text-xs ${activeTab === tab ? "bg-white/30" : "bg-gray-100"}`}>{tabCounts[tab]}</span>
                )}
              </button>
            ))}
          </div>

          {/* Hotels */}
          {activeTab === "hotels" && (
            hotels.length === 0
              ? <EmptyState icon="🏨" text="No hotels listed at this destination yet." />
              : <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {groupHotels(hotels).map(group => (
                    <HotelGroupCard key={group.hotelName} group={group} onViewRooms={() => setRoomPicker(group)} />
                  ))}
                </div>
          )}

          {/* Tours */}
          {activeTab === "tours" && (
            tours.length === 0
              ? <EmptyState icon="🎒" text="No tour packages listed at this destination yet." />
              : <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {tours.map(t => <ListingCard key={t.id} listing={t} icon="🎒" onBook={() => setTourModal(t)} />)}
                </div>
          )}

          {/* Guides */}
          {activeTab === "guides" && (
            guides.length === 0
              ? <EmptyState icon="🧭" text="No tour guides registered for this destination yet." />
              : <div className="grid gap-4 sm:grid-cols-2">
                  {guides.map(g => <GuideCard key={g.id} guide={g} onBook={() => setGuideModal(g)} />)}
                </div>
          )}

          {/* Reviews */}
          {activeTab === "reviews" && (
            <div className="rounded-2xl bg-white p-5 shadow-sm">
              {reviews.length === 0
                ? <p className="py-8 text-center text-sm text-gray-400">No reviews yet for this destination.</p>
                : <ul className="divide-y">
                    {reviews.map(r => (
                      <li key={r.id} className="py-4">
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-medium text-gray-700">{r.tourist?.name ?? "Traveler"}</span>
                          <div className="flex items-center gap-2">
                            <span className="text-yellow-400">{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</span>
                            {r.sentiment && (
                              <span className={`rounded-full px-2 py-0.5 text-xs ${SENTIMENT_COLORS[r.sentiment] ?? ""}`}>{r.sentiment}</span>
                            )}
                          </div>
                        </div>
                        <p className="text-sm text-gray-600">{r.text}</p>
                        <p className="mt-1 text-xs text-gray-400">{new Date(r.createdAt).toLocaleDateString()}</p>
                      </li>
                    ))}
                  </ul>
              }
            </div>
          )}
        </div>
      </div>
    </>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function EmptyState({ icon, text }: { icon: string; text: string }) {
  return (
    <div className="flex flex-col items-center py-16 text-center rounded-2xl bg-white shadow-sm">
      <span className="text-5xl">{icon}</span>
      <p className="mt-3 text-gray-400">{text}</p>
    </div>
  );
}

function ListingCard({ listing, icon, onBook }: { listing: Listing; icon: string; onBook: () => void }) {
  const img = listing.images[0];
  return (
    <div className="rounded-2xl bg-white shadow-sm overflow-hidden flex flex-col">
      <div className="relative h-40 bg-gray-100">
        {img ? <img src={img} alt={listing.name} className="h-full w-full object-cover" /> :
          <div className="flex h-full items-center justify-center text-4xl">{icon}</div>}
        {listing.averageRating > 0 && (
          <span className="absolute top-2 right-2 rounded-full bg-black/50 px-2 py-0.5 text-xs text-yellow-300 backdrop-blur-sm">
            ★ {listing.averageRating.toFixed(1)}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-semibold text-gray-900">{listing.name}</h3>
        <p className="mt-1 text-xs text-gray-400">{listing.provider.businessName}</p>
        <p className="mt-1 text-sm text-gray-500 line-clamp-2">{listing.description}</p>
        {listing.amenities.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {listing.amenities.slice(0, 3).map(a => (
              <span key={a} className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-500">{a}</span>
            ))}
          </div>
        )}
        {listing.guideInfo && (
          <p className="mt-1 text-xs text-secondary-600">Guide: {listing.guideInfo.name} · {listing.guideInfo.languages?.join(", ")}</p>
        )}
        <div className="mt-auto flex items-center justify-between pt-3">
          <div>
            <span className="font-bold text-primary-600">{splitPrice(listing.price).etb}</span>
            <span className="ml-1 text-xs text-gray-400">/ person · approx.</span>
          </div>
          <button onClick={onBook}
            className="rounded-lg bg-primary-500 px-4 py-1.5 text-sm font-semibold text-white hover:bg-primary-600">
            Book Now
          </button>
        </div>
      </div>
    </div>
  );
}

function GuideCard({ guide, onBook }: { guide: TourGuide; onBook: () => void }) {
  const hasListings = guide.tourListings.length > 0;
  const lowestPrice = hasListings ? Math.min(...guide.tourListings.map(l => l.price)) : null;
  return (
    <div className="rounded-2xl bg-white shadow-sm p-5 flex gap-4">
      <div className="flex-shrink-0">
        {guide.photoUrl
          ? <img src={guide.photoUrl} alt={guide.name} className="h-16 w-16 rounded-full object-cover" />
          : <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary-100 text-2xl">🧭</div>}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-bold text-gray-900">{guide.name}</h3>
            <p className="text-xs text-gray-400">{guide.provider.businessName}</p>
          </div>
          {lowestPrice !== null && (
            <div className="flex-shrink-0 text-right">
              <span className="font-bold text-primary-600 text-sm">{splitPrice(lowestPrice).etb}</span>
              <span className="block text-xs text-gray-400">per trip</span>
            </div>
          )}
        </div>
        <p className="mt-1 text-xs text-gray-600">Experience: {guide.experience}</p>
        {guide.languages.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1">
            {guide.languages.map(l => <span key={l} className="rounded-full bg-blue-50 px-2 py-0.5 text-xs text-blue-600">🌐 {l}</span>)}
          </div>
        )}
        {guide.specialties.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1">
            {guide.specialties.slice(0, 3).map(s => <span key={s} className="rounded-full bg-secondary-50 px-2 py-0.5 text-xs text-secondary-600">{s}</span>)}
          </div>
        )}
        {guide.bio && <p className="mt-1 text-xs text-gray-500 line-clamp-2">{guide.bio}</p>}
        {guide.tourListings.length > 0 && (
          <p className="mt-1 text-xs text-gray-400">{guide.tourListings.length} tour package{guide.tourListings.length > 1 ? "s" : ""} available</p>
        )}
        <div className="mt-3 flex gap-2">
          {guide.phone && (
            <a href={`tel:${guide.phone}`} className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50">📞 Call</a>
          )}
          <button onClick={onBook} disabled={!hasListings}
            className="flex-1 rounded-lg bg-green-600 py-1.5 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-40 disabled:cursor-not-allowed">
            {hasListings ? "Book Guide" : "Not Bookable"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Room type badge helper ────────────────────────────────────────────────────
function getRoomTypeBadge(name: string): { label: string; color: string; icon: string } {
  const n = name.toLowerCase();
  if (n.includes("presidential"))  return { label: "Presidential",    color: "bg-yellow-100 text-yellow-800 border-yellow-300",  icon: "👑" };
  if (n.includes("penthouse"))     return { label: "Penthouse",       color: "bg-purple-100 text-purple-800 border-purple-300",  icon: "🌟" };
  if (n.includes("suite"))         return { label: "Suite",           color: "bg-purple-100 text-purple-800 border-purple-300",  icon: "✨" };
  if (n.includes("vip"))           return { label: "VIP Room",        color: "bg-amber-100 text-amber-800 border-amber-300",     icon: "⭐" };
  if (n.includes("deluxe villa") || n.includes("villa")) return { label: "Deluxe Villa", color: "bg-rose-100 text-rose-800 border-rose-300", icon: "🏡" };
  if (n.includes("business"))      return { label: "Business Class",  color: "bg-blue-100 text-blue-800 border-blue-300",        icon: "💼" };
  if (n.includes("family bungalow") || n.includes("bungalow")) return { label: "Family Bungalow", color: "bg-green-100 text-green-800 border-green-300", icon: "👨‍👩‍👧‍👦" };
  if (n.includes("family"))        return { label: "Family Room",     color: "bg-green-100 text-green-800 border-green-300",     icon: "👨‍👩‍👧" };
  if (n.includes("cottage"))       return { label: "Garden Cottage",  color: "bg-lime-100 text-lime-800 border-lime-300",        icon: "🌿" };
  if (n.includes("standard") || n.includes("normal")) return { label: "Standard Room", color: "bg-gray-100 text-gray-700 border-gray-300", icon: "🛏️" };
  return { label: "Room",  color: "bg-gray-100 text-gray-700 border-gray-300", icon: "🛏️" };
}

// ─── Hotel Group Card ─────────────────────────────────────────────────────────
function HotelGroupCard({ group, onViewRooms }: { group: HotelGroup; onViewRooms: () => void }) {
  const USD_TO_ETB = 57;
  return (
    <div className="rounded-2xl bg-white shadow-sm overflow-hidden flex flex-col border border-gray-100 hover:shadow-md transition-shadow">
      {/* Cover image */}
      <div className="relative h-44 bg-gray-100">
        {group.coverImage
          ? <img src={group.coverImage} alt={group.hotelName} className="h-full w-full object-cover" />
          : <div className="flex h-full items-center justify-center text-5xl">🏨</div>}
        {group.avgRating > 0 && (
          <span className="absolute top-3 right-3 flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-xs font-bold text-yellow-300 backdrop-blur-sm">
            ★ {group.avgRating.toFixed(1)}
          </span>
        )}
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-3">
          <span className="text-xs font-semibold text-white/80">{group.provider}</span>
        </div>
      </div>

      {/* Info */}
      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-bold text-gray-900 text-base">{group.hotelName}</h3>

        {/* Room type chips */}
        <div className="mt-2 flex flex-wrap gap-1.5">
          {group.rooms.slice(0, 4).map(room => {
            const badge = getRoomTypeBadge(room.name);
            return (
              <span key={room.id} className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${badge.color}`}>
                {badge.icon} {badge.label}
              </span>
            );
          })}
          {group.rooms.length > 4 && (
            <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-500">+{group.rooms.length - 4} more</span>
          )}
        </div>

        {/* Price range */}
        <div className="mt-3 flex items-center justify-between">
          <div>
            <span className="text-xs text-gray-400">From </span>
            <span className="font-bold text-primary-600 text-sm">ETB {Math.round(group.minPrice * USD_TO_ETB).toLocaleString()}</span>
            <span className="text-xs text-gray-400"> /night</span>
          </div>
          <span className="text-xs text-gray-400">{group.rooms.length} room type{group.rooms.length > 1 ? "s" : ""}</span>
        </div>

        {/* Button */}
        <button
          onClick={onViewRooms}
          className="mt-3 w-full rounded-xl bg-primary-500 py-2.5 text-sm font-bold text-white hover:bg-primary-600 transition flex items-center justify-center gap-2"
        >
          🛏️ View Room Types
        </button>
      </div>
    </div>
  );
}

// ─── Room Picker Modal ────────────────────────────────────────────────────────
function RoomPickerModal({ group, onSelect, onClose }: {
  group: HotelGroup;
  onSelect: (room: Listing) => void;
  onClose: () => void;
}) {
  const USD_TO_ETB = 57;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">

        {/* Header */}
        <div className="relative flex-shrink-0">
          <div className="relative h-32">
            {group.coverImage
              ? <img src={group.coverImage} alt={group.hotelName} className="h-full w-full object-cover" />
              : <div className="h-full w-full bg-blue-100 flex items-center justify-center text-5xl">🏨</div>}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-black/20" />
            <button onClick={onClose}
              className="absolute top-3 right-3 h-8 w-8 rounded-full bg-black/40 text-white flex items-center justify-center hover:bg-black/60 text-sm font-bold">✕</button>
            <div className="absolute bottom-3 left-4">
              <p className="text-xs text-white/70 font-semibold">{group.provider}</p>
              <h2 className="text-xl font-bold text-white">{group.hotelName}</h2>
              <p className="text-xs text-white/70">{group.rooms.length} room type{group.rooms.length > 1 ? "s" : ""} available</p>
            </div>
          </div>
        </div>

        {/* Room list — scrollable */}
        <div className="overflow-y-auto flex-1 p-4">
          <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">Select a room type</p>
          <div className="space-y-3">
            {group.rooms.map(room => {
              const badge = getRoomTypeBadge(room.name);
              const roomName = room.name.includes(" — ") ? room.name.split(" — ").slice(1).join(" — ") : room.name;
              const available = room.availableDates.filter((d: { booked: number; capacity: number }) => d.booked < d.capacity).length;

              return (
                <div key={room.id}
                  className="rounded-xl border-2 border-gray-100 hover:border-primary-300 transition overflow-hidden">
                  <div className="flex gap-3 p-3">
                    {/* Room image */}
                    <div className="flex-shrink-0 h-20 w-28 rounded-lg overflow-hidden bg-gray-100">
                      {room.images[0]
                        ? <img src={room.images[0]} alt={roomName} className="h-full w-full object-cover" />
                        : <div className="h-full w-full flex items-center justify-center text-2xl">🛏️</div>}
                    </div>

                    {/* Room details */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-bold ${badge.color}`}>
                          {badge.icon} {badge.label}
                        </span>
                        {available > 0
                          ? <span className="text-xs text-emerald-600 font-semibold flex-shrink-0">{available} avail.</span>
                          : <span className="text-xs text-rose-500 font-semibold flex-shrink-0">Full</span>}
                      </div>

                      {/* Amenities */}
                      <div className="flex flex-wrap gap-1 mb-2">
                        {room.amenities.slice(0, 3).map(a => (
                          <span key={a} className="text-xs text-gray-400 bg-gray-50 px-1.5 py-0.5 rounded">{a}</span>
                        ))}
                        {room.amenities.length > 3 && (
                          <span className="text-xs text-gray-400">+{room.amenities.length - 3}</span>
                        )}
                      </div>

                      {/* Price + Book button */}
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="font-bold text-primary-600 text-sm">
                            ETB {Math.round(room.price * USD_TO_ETB).toLocaleString()}
                          </span>
                          <span className="text-xs text-gray-400"> /night</span>
                        </div>
                        <button
                          onClick={() => onSelect(room)}
                          disabled={available === 0}
                          className="rounded-lg bg-primary-500 px-4 py-1.5 text-xs font-bold text-white hover:bg-primary-600 disabled:opacity-40 disabled:cursor-not-allowed transition flex-shrink-0"
                        >
                          {available > 0 ? "Book Now" : "Full"}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Description */}
                  {room.description && (
                    <div className="px-3 pb-3">
                      <p className="text-xs text-gray-400 line-clamp-1">{room.description}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="flex-shrink-0 px-4 py-3 border-t border-gray-100 bg-gray-50">
          <button onClick={onClose} className="w-full rounded-xl border-2 border-gray-200 py-2.5 text-sm font-semibold text-gray-500 hover:bg-gray-100 transition">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
