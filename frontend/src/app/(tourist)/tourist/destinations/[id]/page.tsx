"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import api from "@/lib/api";
import { splitPrice } from "@/lib/price";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Destination {
  id: string;
  name: string;
  description: string;
  category: string;
  region: string;
  latitude: number;
  longitude: number;
  images: string[];
  activities: string[];
  averageRating: number;
  reviewCount: number;
  emergencyContacts: Array<{ name: string; phone: string }>;
}

interface Review {
  id: string;
  rating: number;
  text: string;
  sentiment: string;
  createdAt: string;
  tourist?: { name: string } | null;
}

interface Weather {
  description: string;
  temperature: number;
  humidity: number;
  windSpeed: number;
  icon: string;
}

interface Listing {
  id: string;
  name: string;
  description: string;
  category: string;
  price: number;
  images: string[];
  amenities: string[];
  averageRating: number;
  reviewCount: number;
  guideInfo?: {
    name: string;
    languages: string[];
    experience: string;
    contact: string;
  };
  availableDates: Array<{ date: string; capacity: number; booked: number }>;
  provider: {
    businessName: string;
    contactPhone: string;
    contactEmail: string;
  };
}

interface TourGuide {
  id: string;
  name: string;
  languages: string[];
  specialties: string[];
  experience: string;
  bio?: string;
  photoUrl?: string;
  phone?: string;
  email?: string;
  provider: { businessName: string };
  tourListings: Array<{
    id: string;
    name: string;
    price: number;
    availableDates: unknown[];
  }>;
}

interface BookingForm {
  listingId: string;
  listingName: string;
  price: number;
  startDate: string;
  endDate: string;
  guestCount: string;
  loading: boolean;
  error: string;
  success: boolean;
}

const CATEGORY_FALLBACK: Record<string, string> = {
  "Cultural & Historical":
    "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6e/Lalibela_Ethiopia.jpg/1200px-Lalibela_Ethiopia.jpg",
  "Nature & Wildlife":
    "https://upload.wikimedia.org/wikipedia/commons/thumb/3/3a/Simien_mountains_Gelada.jpg/1200px-Simien_mountains_Gelada.jpg",
  "Adventure & Geology":
    "https://upload.wikimedia.org/wikipedia/commons/thumb/1/13/Erta_Ale_Lava_Lake.jpg/1200px-Erta_Ale_Lava_Lake.jpg",
  "Cultural & Tribal":
    "https://upload.wikimedia.org/wikipedia/commons/thumb/5/5b/Mursi_women_Omo_Valley.jpg/800px-Mursi_women_Omo_Valley.jpg",
};

const SENTIMENT_COLORS: Record<string, string> = {
  POSITIVE: "bg-green-100 text-green-700",
  NEGATIVE: "bg-red-100 text-red-700",
  NEUTRAL: "bg-gray-100 text-gray-600",
};

const DEFAULT_DESTINATION_IMAGE = CATEGORY_FALLBACK["Cultural & Historical"]!;

function responseData(response: unknown): unknown {
  if (!response || typeof response !== "object") return undefined;
  const body = (response as { data?: unknown }).data;
  if (!body || typeof body !== "object") return undefined;
  return (body as { data?: unknown }).data;
}

function responseArray<T>(response: unknown): T[] {
  const data = responseData(response);
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === "object") {
    const items =
      (data as { items?: unknown; results?: unknown }).items ??
      (data as { results?: unknown }).results;
    if (Array.isArray(items)) return items as T[];
  }
  return [];
}

function normalizeDestination(value: unknown): Destination | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Record<string, unknown>;
  if (typeof item.id !== "string" || typeof item.name !== "string") return null;
  const contacts = Array.isArray(item.emergencyContacts)
    ? item.emergencyContacts.filter(
        (contact): contact is { name: string; phone: string } =>
          Boolean(contact) &&
          typeof contact === "object" &&
          typeof (contact as { name?: unknown }).name === "string" &&
          typeof (contact as { phone?: unknown }).phone === "string",
      )
    : [];
  return {
    id: item.id,
    name: item.name,
    description: typeof item.description === "string" ? item.description : "",
    category: typeof item.category === "string" ? item.category : "Other",
    region: typeof item.region === "string" ? item.region : "Ethiopia",
    latitude: Number.isFinite(Number(item.latitude))
      ? Number(item.latitude)
      : 0,
    longitude: Number.isFinite(Number(item.longitude))
      ? Number(item.longitude)
      : 0,
    images: Array.isArray(item.images)
      ? item.images.filter(
          (image): image is string =>
            typeof image === "string" && image.length > 0,
        )
      : [],
    activities: Array.isArray(item.activities)
      ? item.activities.filter(
          (activity): activity is string => typeof activity === "string",
        )
      : [],
    averageRating: Number.isFinite(Number(item.averageRating))
      ? Number(item.averageRating)
      : 0,
    reviewCount: Number.isFinite(Number(item.reviewCount))
      ? Number(item.reviewCount)
      : 0,
    emergencyContacts: contacts,
  };
}

// ─── Booking Modal ────────────────────────────────────────────────────────────

function BookingModal({
  form,
  onChange,
  onConfirm,
  onClose,
}: {
  form: BookingForm;
  onChange: (f: Partial<BookingForm>) => void;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              Book: {form.listingName}
            </h2>
            <p className="text-sm font-semibold text-primary-600">
              {splitPrice(form.price).etb}{" "}
              <span className="text-gray-400 font-normal">
                / person · approximate
              </span>
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1 hover:bg-gray-100 text-gray-400"
          >
            ✕
          </button>
        </div>

        {form.success ? (
          <div className="rounded-xl bg-green-50 p-6 text-center">
            <div className="text-4xl mb-2">✅</div>
            <p className="font-semibold text-green-700">Booking submitted!</p>
            <p className="text-sm text-green-600 mt-1">
              The provider will confirm your booking shortly. Check{" "}
              <strong>My Bookings</strong> for updates.
            </p>
            <button
              onClick={onClose}
              className="mt-4 rounded-lg bg-primary-500 px-6 py-2 text-sm font-semibold text-white hover:bg-primary-600"
            >
              Done
            </button>
          </div>
        ) : (
          <>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={form.startDate}
                    min={new Date().toISOString().split("T")[0]}
                    onChange={(e) => onChange({ startDate: e.target.value })}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600">
                    End Date
                  </label>
                  <input
                    type="date"
                    value={form.endDate}
                    min={
                      form.startDate || new Date().toISOString().split("T")[0]
                    }
                    onChange={(e) => onChange({ endDate: e.target.value })}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">
                  Number of Guests
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={form.guestCount}
                  onChange={(e) => onChange({ guestCount: e.target.value })}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none"
                />
              </div>
            </div>

            {form.error && (
              <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
                {form.error}
              </p>
            )}

            <div className="mt-4 flex gap-2">
              <button
                onClick={onClose}
                className="flex-1 rounded-lg border border-gray-300 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={onConfirm}
                disabled={form.loading || !form.startDate || !form.endDate}
                className="flex-1 rounded-lg bg-primary-500 py-2 text-sm font-semibold text-white hover:bg-primary-600 disabled:opacity-50"
              >
                {form.loading ? "Booking…" : "Confirm Booking"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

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
  const [activeTab, setActiveTab] = useState<
    "hotels" | "tours" | "guides" | "reviews"
  >("hotels");
  const [bookingForm, setBookingForm] = useState<BookingForm | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");
    setSectionWarnings([]);
    setDest(null);
    setReviews([]);
    setWeather(null);
    setHotels([]);
    setTours([]);
    setGuides([]);
    setSaved(false);
    setSaveError("");
    setActiveImage(0);

    void (async () => {
      try {
        const destRes = await api.get(
          `/destinations/${encodeURIComponent(id)}`,
        );
        const destination = normalizeDestination(responseData(destRes));
        if (!destination)
          throw new Error("Destination not found or not published.");
        if (!active) return;
        setDest(destination);
        setLoading(false);
      } catch (cause) {
        if (!active) return;
        const status = (cause as { response?: { status?: number } })?.response
          ?.status;
        setLoadError(
          status === 404
            ? "This destination was not found or is no longer published. Return to the destination list and choose an active place."
            : "The destination could not be loaded. Check the backend connection and try again.",
        );
        setLoading(false);
        return;
      }

      const [reviewsResult, listingsResult, guidesResult, weatherResult] =
        await Promise.allSettled([
          api.get(`/destinations/${encodeURIComponent(id)}/reviews`),
          api.get(`/destinations/${encodeURIComponent(id)}/listings`),
          api.get(`/destinations/${encodeURIComponent(id)}/guides`),
          api.get(`/destinations/${encodeURIComponent(id)}/weather`),
        ]);
      if (!active) return;

      const warnings: string[] = [];
      if (reviewsResult.status === "fulfilled") {
        setReviews(responseArray<Review>(reviewsResult.value));
      } else {
        warnings.push("reviews");
      }
      if (listingsResult.status === "fulfilled") {
        const allListings = responseArray<Listing>(listingsResult.value);
        setHotels(
          allListings.filter((listing) => listing.category === "ACCOMMODATION"),
        );
        setTours(
          allListings.filter((listing) => listing.category === "TOUR_PACKAGE"),
        );
      } else {
        warnings.push("hotels and tours");
      }
      if (guidesResult.status === "fulfilled") {
        const resultGuides = responseArray<TourGuide>(guidesResult.value);
        setGuides(
          resultGuides.map((guide) => ({
            ...guide,
            languages: Array.isArray(guide.languages) ? guide.languages : [],
            specialties: Array.isArray(guide.specialties)
              ? guide.specialties
              : [],
            tourListings: Array.isArray(guide.tourListings)
              ? guide.tourListings
              : [],
            provider: guide.provider ?? { businessName: "Local guide" },
          })),
        );
      } else {
        warnings.push("guides");
      }
      if (weatherResult.status === "fulfilled") {
        setWeather(responseData(weatherResult.value) as Weather | null);
      } else {
        warnings.push("weather");
      }
      setSectionWarnings(warnings);
    })();
    return () => {
      active = false;
    };
  }, [id, reloadKey]);

  async function handleSave() {
    setSaveError("");
    setSaving(true);
    try {
      await api.post(`/tourist/saved-destinations/${id}`);
      setSaved(true);
    } catch {
      setSaveError(
        "Could not save this destination. Please sign in again or retry.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function confirmBooking() {
    if (!bookingForm) return;
    const start = new Date(`${bookingForm.startDate}T00:00:00`);
    const end = new Date(`${bookingForm.endDate}T00:00:00`);
    const guests = Number(bookingForm.guestCount);
    if (
      !Number.isFinite(start.getTime()) ||
      !Number.isFinite(end.getTime()) ||
      end < start
    ) {
      setBookingForm(
        (form) =>
          form && {
            ...form,
            error: "Choose a valid end date on or after the start date.",
          },
      );
      return;
    }
    if (!Number.isInteger(guests) || guests < 1 || guests > 20) {
      setBookingForm(
        (form) =>
          form && {
            ...form,
            error: "Enter a whole number of guests from 1 to 20.",
          },
      );
      return;
    }
    setBookingForm((f) => f && { ...f, loading: true, error: "" });
    try {
      await api.post("/bookings", {
        listingId: bookingForm.listingId,
        startDate: new Date(bookingForm.startDate).toISOString(),
        endDate: new Date(bookingForm.endDate).toISOString(),
        guestCount: guests,
      });
      setBookingForm((f) => f && { ...f, loading: false, success: true });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })
          ?.response?.data?.error?.message ??
        "Booking failed. Please try again.";
      setBookingForm((f) => f && { ...f, loading: false, error: msg });
    }
  }

  function openBooking(listing: Listing) {
    setBookingForm({
      listingId: listing.id,
      listingName: listing.name,
      price: listing.price,
      startDate: "",
      endDate: "",
      guestCount: "1",
      loading: false,
      error: "",
      success: false,
    });
  }

  function openGuideBooking(guide: TourGuide) {
    const listing = guide.tourListings[0];
    if (!listing) return;
    setBookingForm({
      listingId: listing.id,
      listingName: `${guide.name} — ${listing.name}`,
      price: listing.price,
      startDate: "",
      endDate: "",
      guestCount: "1",
      loading: false,
      error: "",
      success: false,
    });
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary-300 border-t-primary-600" />
      </div>
    );
  }

  if (!dest) {
    return (
      <section
        className="mx-auto my-12 max-w-xl rounded-2xl bg-white p-8 text-center shadow-sm"
        role="alert"
      >
        <h1 className="text-xl font-bold text-gray-900">
          {loadError
            ? "We couldn’t open this destination"
            : "Destination not found"}
        </h1>
        <p className="mt-2 text-sm text-gray-600">
          {loadError ||
            "This destination may have been removed or unpublished."}
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => setReloadKey((value) => value + 1)}
            className="rounded-lg bg-primary-500 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-600"
          >
            Try again
          </button>
          <Link
            href="/tourist/destinations"
            className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            All destinations
          </Link>
        </div>
      </section>
    );
  }

  const heroImage =
    dest.images[0] ||
    CATEGORY_FALLBACK[dest.category] ||
    DEFAULT_DESTINATION_IMAGE;
  const tabCounts = {
    hotels: hotels.length,
    tours: tours.length,
    guides: guides.length,
    reviews: reviews.length,
  };

  return (
    <>
      {bookingForm && (
        <BookingModal
          form={bookingForm}
          onChange={(f) => setBookingForm((prev) => prev && { ...prev, ...f })}
          onConfirm={() => void confirmBooking()}
          onClose={() => setBookingForm(null)}
        />
      )}

      <div className="min-h-screen bg-gray-50">
        {/* Hero image */}
        <div className="relative h-72 overflow-hidden md:h-96">
          <img
            src={dest.images[activeImage] || heroImage}
            alt={dest.name}
            className="h-full w-full object-cover"
            onError={(e) => {
              const image = e.currentTarget;
              if (image.dataset.fallbackApplied) {
                image.style.visibility = "hidden";
                return;
              }
              image.dataset.fallbackApplied = "true";
              image.src = heroImage;
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 p-6">
            <div className="flex items-end justify-between">
              <div>
                <h1 className="text-3xl font-extrabold text-white drop-shadow md:text-4xl">
                  {dest.name}
                </h1>
                <p className="mt-1 text-white/80">
                  {dest.region} · {dest.category}
                </p>
                <div className="mt-1 flex items-center gap-1">
                  <span className="text-yellow-400">★</span>
                  <span className="text-white font-medium">
                    {dest.averageRating.toFixed(1)}
                  </span>
                  <span className="text-white/60 text-sm">
                    ({dest.reviewCount} reviews)
                  </span>
                </div>
              </div>
              <button
                onClick={handleSave}
                disabled={saving || saved}
                className="rounded-xl border border-white/40 bg-white/10 px-4 py-2 text-sm font-semibold text-white backdrop-blur-sm hover:bg-white/20 disabled:opacity-50"
              >
                {saved ? "✓ Saved" : saving ? "…" : "💾 Save"}
              </button>
            </div>
          </div>
          {/* Thumbnail strip */}
          {dest.images.length > 1 && (
            <div className="absolute bottom-0 right-0 flex gap-1 p-2">
              {dest.images.slice(0, 5).map((img, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setActiveImage(i)}
                  aria-label={`Show photo ${i + 1} of ${dest.name}`}
                  aria-pressed={i === activeImage}
                  className={`h-10 w-14 overflow-hidden rounded ${i === activeImage ? "ring-2 ring-white" : "opacity-70"}`}
                >
                  <img
                    src={img}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="mx-auto max-w-5xl px-4 py-6">
          {saveError && (
            <p
              role="alert"
              className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {saveError}
            </p>
          )}
          {sectionWarnings.length > 0 && (
            <div
              role="status"
              className="mb-4 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between"
            >
              <span>
                Some destination details could not load:{" "}
                {sectionWarnings.join(", ")}. The destination itself is
                available.
              </span>
              <button
                type="button"
                onClick={() => setReloadKey((value) => value + 1)}
                className="font-semibold underline"
              >
                Reload details
              </button>
            </div>
          )}
          {/* About + Weather row */}
          <div className="mb-5 grid gap-4 md:grid-cols-3">
            <div className="md:col-span-2 rounded-2xl bg-white p-5 shadow-sm">
              <h2 className="mb-2 font-semibold text-gray-800">
                About {dest.name}
              </h2>
              <p className="text-gray-600 leading-relaxed text-sm">
                {dest.description}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {dest.activities.map((a) => (
                  <span
                    key={a}
                    className="rounded-full bg-secondary-100 px-3 py-1 text-xs text-secondary-700"
                  >
                    {a}
                  </span>
                ))}
              </div>
            </div>
            <div className="rounded-2xl bg-white p-5 shadow-sm">
              <h2 className="mb-3 font-semibold text-gray-800">⛅ Weather</h2>
              {weather ? (
                <div>
                  <p className="text-3xl font-bold text-gray-800">
                    {weather.temperature}°C
                  </p>
                  <p className="capitalize text-gray-500 text-sm mt-1">
                    {weather.description}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">
                    💧 {weather.humidity}% · 💨 {weather.windSpeed} m/s
                  </p>
                </div>
              ) : (
                <p className="text-sm text-gray-400">Unavailable</p>
              )}
              <div className="mt-3 border-t pt-3">
                <h3 className="text-xs font-semibold text-gray-600 mb-1">
                  📍 Location
                </h3>
                <a
                  href={`https://www.google.com/maps?q=${dest.latitude},${dest.longitude}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-primary-600 hover:underline"
                >
                  Open in Google Maps →
                </a>
              </div>
            </div>
          </div>

          {/* Emergency contacts */}
          {dest.emergencyContacts.length > 0 && (
            <div className="mb-5 rounded-2xl bg-red-50 p-4 shadow-sm">
              <h2 className="mb-2 text-sm font-semibold text-red-700">
                🆘 Emergency Contacts
              </h2>
              <div className="flex flex-wrap gap-4">
                {dest.emergencyContacts.map((c, i) => (
                  <div key={i} className="text-sm">
                    <span className="font-medium text-red-700">{c.name}:</span>{" "}
                    <a
                      href={`tel:${c.phone}`}
                      className="text-red-600 hover:underline"
                    >
                      {c.phone}
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tabs: Hotels | Tours | Guides | Reviews */}
          <div className="mb-4 flex gap-1 overflow-x-auto rounded-2xl bg-white p-1 shadow-sm">
            {(["hotels", "tours", "guides", "reviews"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`flex-1 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold capitalize transition ${
                  activeTab === tab
                    ? "bg-primary-500 text-white shadow-sm"
                    : "text-gray-600 hover:bg-gray-50"
                }`}
              >
                {tab === "hotels" && "🏨 "}
                {tab === "tours" && "🎒 "}
                {tab === "guides" && "🧭 "}
                {tab === "reviews" && "⭐ "}
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
                {tabCounts[tab] > 0 && (
                  <span
                    className={`ml-1 rounded-full px-1.5 py-0.5 text-xs ${activeTab === tab ? "bg-white/30" : "bg-gray-100"}`}
                  >
                    {tabCounts[tab]}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* ── Hotels Tab ────────────────────────────────────────────── */}
          {activeTab === "hotels" && (
            <div>
              {hotels.length === 0 ? (
                <EmptyState
                  icon="🏨"
                  text="No hotels listed at this destination yet."
                />
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {hotels.map((h) => (
                    <ListingCard
                      key={h.id}
                      listing={h}
                      icon="🏨"
                      onBook={() => openBooking(h)}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── Tours Tab ─────────────────────────────────────────────── */}
          {activeTab === "tours" && (
            <div>
              {tours.length === 0 ? (
                <EmptyState
                  icon="🎒"
                  text="No tour packages listed at this destination yet."
                />
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {tours.map((t) => (
                    <ListingCard
                      key={t.id}
                      listing={t}
                      icon="🎒"
                      onBook={() => openBooking(t)}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── Guides Tab ────────────────────────────────────────────── */}
          {activeTab === "guides" && (
            <div>
              {guides.length === 0 ? (
                <EmptyState
                  icon="🧭"
                  text="No tour guides registered for this destination yet."
                />
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {guides.map((g) => (
                    <GuideCard
                      key={g.id}
                      guide={g}
                      onBook={() => openGuideBooking(g)}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── Reviews Tab ───────────────────────────────────────────── */}
          {activeTab === "reviews" && (
            <div className="rounded-2xl bg-white p-5 shadow-sm">
              {reviews.length === 0 ? (
                <p className="py-8 text-center text-sm text-gray-400">
                  No reviews yet for this destination.
                </p>
              ) : (
                <ul className="divide-y">
                  {reviews.map((r) => (
                    <li key={r.id} className="py-4">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-medium text-gray-700">
                          {r.tourist?.name ?? "Traveler"}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-yellow-400">
                            {"★".repeat(r.rating)}
                            {"☆".repeat(5 - r.rating)}
                          </span>
                          {r.sentiment && (
                            <span
                              className={`rounded-full px-2 py-0.5 text-xs ${SENTIMENT_COLORS[r.sentiment] ?? ""}`}
                            >
                              {r.sentiment}
                            </span>
                          )}
                        </div>
                      </div>
                      <p className="text-sm text-gray-600">{r.text}</p>
                      <p className="mt-1 text-xs text-gray-400">
                        {new Date(r.createdAt).toLocaleDateString()}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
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

function ListingCard({
  listing,
  icon,
  onBook,
}: {
  listing: Listing;
  icon: string;
  onBook: () => void;
}) {
  const img = listing.images[0];
  return (
    <div className="rounded-2xl bg-white shadow-sm overflow-hidden flex flex-col">
      <div className="relative h-40 bg-gray-100">
        {img ? (
          <img
            src={img}
            alt={listing.name}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-4xl">
            {icon}
          </div>
        )}
        {listing.averageRating > 0 && (
          <span className="absolute top-2 right-2 rounded-full bg-black/50 px-2 py-0.5 text-xs text-yellow-300 backdrop-blur-sm">
            ★ {listing.averageRating.toFixed(1)}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-semibold text-gray-900">{listing.name}</h3>
        <p className="mt-1 text-xs text-gray-400">
          {listing.provider.businessName}
        </p>
        <p className="mt-1 text-sm text-gray-500 line-clamp-2">
          {listing.description}
        </p>
        {listing.amenities.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {listing.amenities.slice(0, 3).map((a) => (
              <span
                key={a}
                className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-500"
              >
                {a}
              </span>
            ))}
          </div>
        )}
        {listing.guideInfo && (
          <p className="mt-1 text-xs text-secondary-600">
            Guide: {listing.guideInfo.name} ·{" "}
            {listing.guideInfo.languages.join(", ")}
          </p>
        )}
        <div className="mt-auto flex items-center justify-between pt-3">
          <div>
            <span className="font-bold text-primary-600">
              {splitPrice(listing.price).etb}
            </span>
            <span className="ml-1 text-xs text-gray-400">
              / person · approx.
            </span>
          </div>
          <button
            onClick={onBook}
            className="rounded-lg bg-primary-500 px-4 py-1.5 text-sm font-semibold text-white hover:bg-primary-600"
          >
            Book Now
          </button>
        </div>
      </div>
    </div>
  );
}

function GuideCard({
  guide,
  onBook,
}: {
  guide: TourGuide;
  onBook: () => void;
}) {
  const hasListings = guide.tourListings.length > 0;
  const lowestPrice = hasListings
    ? Math.min(...guide.tourListings.map((l) => l.price))
    : null;

  return (
    <div className="rounded-2xl bg-white shadow-sm p-5 flex gap-4">
      {/* Photo */}
      <div className="flex-shrink-0">
        {guide.photoUrl ? (
          <img
            src={guide.photoUrl}
            alt={guide.name}
            className="h-16 w-16 rounded-full object-cover"
          />
        ) : (
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary-100 text-2xl">
            🧭
          </div>
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-bold text-gray-900">{guide.name}</h3>
            <p className="text-xs text-gray-400">
              {guide.provider.businessName}
            </p>
          </div>
          {lowestPrice !== null && (
            <div className="flex-shrink-0 text-right">
              <span className="font-bold text-primary-600 text-sm">
                {splitPrice(lowestPrice).etb}
              </span>
              <span className="block text-xs text-gray-400">
                per trip · approx.
              </span>
            </div>
          )}
        </div>

        <p className="mt-1 text-xs text-gray-600">
          Experience: {guide.experience}
        </p>

        {guide.languages.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1">
            {guide.languages.map((l) => (
              <span
                key={l}
                className="rounded-full bg-blue-50 px-2 py-0.5 text-xs text-blue-600"
              >
                🌐 {l}
              </span>
            ))}
          </div>
        )}

        {guide.specialties.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1">
            {guide.specialties.slice(0, 3).map((s) => (
              <span
                key={s}
                className="rounded-full bg-secondary-50 px-2 py-0.5 text-xs text-secondary-600"
              >
                {s}
              </span>
            ))}
          </div>
        )}

        {guide.bio && (
          <p className="mt-1 text-xs text-gray-500 line-clamp-2">{guide.bio}</p>
        )}

        {guide.tourListings.length > 0 && (
          <p className="mt-1 text-xs text-gray-400">
            {guide.tourListings.length} tour package
            {guide.tourListings.length > 1 ? "s" : ""} available
          </p>
        )}

        <div className="mt-3 flex gap-2">
          {guide.phone && (
            <a
              href={`tel:${guide.phone}`}
              className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50"
            >
              📞 Call
            </a>
          )}
          <button
            onClick={onBook}
            disabled={!hasListings}
            className="flex-1 rounded-lg bg-primary-500 py-1.5 text-sm font-semibold text-white hover:bg-primary-600 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {hasListings ? "Book Guide" : "Not Bookable"}
          </button>
        </div>
      </div>
    </div>
  );
}
