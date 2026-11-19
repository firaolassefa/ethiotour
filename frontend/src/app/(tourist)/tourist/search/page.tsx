"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import api from "@/lib/api";
import { etbToUsd, splitPrice } from "@/lib/price";
import {
  getDestinationImage,
  getLocalDestinationImage,
} from "@/lib/destination-images";

type Tab = "hotels" | "tours" | "transport";
type SortMode = "recommended" | "price-low" | "price-high" | "rating";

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

interface PlaceResult {
  id: string;
  name: string;
  region: string;
  category: string;
  description: string;
  images: string[];
}

function normalizePlace(value: unknown): PlaceResult | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Record<string, unknown>;
  if (typeof item.id !== "string" || typeof item.name !== "string") return null;
  return {
    id: item.id,
    name: item.name,
    region: typeof item.region === "string" ? item.region : "Ethiopia",
    category: typeof item.category === "string" ? item.category : "Destination",
    description: typeof item.description === "string" ? item.description : "",
    images: Array.isArray(item.images)
      ? item.images.filter(
          (image): image is string => typeof image === "string",
        )
      : [],
  };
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
  const [hasSearched, setHasSearched] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [sortMode, setSortMode] = useState<SortMode>("recommended");
  const [placeQuery, setPlaceQuery] = useState("");
  const [placeResults, setPlaceResults] = useState<PlaceResult[]>([]);
  const [placeSearching, setPlaceSearching] = useState(false);
  const [placeError, setPlaceError] = useState("");

  useEffect(() => {
    const query = placeQuery.trim();
    if (query.length < 2) {
      setPlaceResults([]);
      setPlaceSearching(false);
      setPlaceError("");
      return;
    }

    setPlaceResults([]);
    setPlaceSearching(true);
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setPlaceSearching(true);
      setPlaceError("");
      try {
        const response = await api.get("/destinations", {
          params: { q: query },
          signal: controller.signal,
        });
        const raw: unknown = response.data?.data;
        if (!Array.isArray(raw))
          throw new Error("Unexpected destinations response");
        setPlaceResults(
          raw
            .map(normalizePlace)
            .filter((place): place is PlaceResult => place !== null),
        );
      } catch {
        if (controller.signal.aborted) return;
        setPlaceResults([]);
        setPlaceError(
          "Could not search EthioTour destinations. Check the backend connection and retry.",
        );
      } finally {
        if (!controller.signal.aborted) setPlaceSearching(false);
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [placeQuery]);

  // Hotel filters
  const [hotelFilters, setHotelFilters] = useState({
    destination: "",
    checkIn: "",
    checkOut: "",
    guests: "1",
    priceMax: "",
  });
  // Tour filters
  const [tourFilters, setTourFilters] = useState({
    destination: "",
    date: "",
    budgetMax: "",
  });
  // Transport filters
  const [transportFilters, setTransportFilters] = useState({
    origin: "",
    destination: "",
    date: "",
  });

  const [booking, setBooking] = useState<BookingState>({
    listing: null,
    startDate: "",
    endDate: "",
    guestCount: "1",
    loading: false,
    error: "",
    success: false,
  });

  async function searchHotels(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const guests = Number(hotelFilters.guests);
    if (!hotelFilters.destination.trim()) {
      setSearchError("Enter a destination to search for stays.");
      setHasSearched(false);
      return;
    }
    if (!Number.isInteger(guests) || guests < 1) {
      setSearchError("Enter at least 1 guest.");
      setHasSearched(false);
      return;
    }
    if (
      hotelFilters.checkIn &&
      hotelFilters.checkOut &&
      hotelFilters.checkOut <= hotelFilters.checkIn
    ) {
      setSearchError("Check-out must be after check-in.");
      setHasSearched(false);
      return;
    }
    setSearching(true);
    setSearchError("");
    setHasSearched(true);
    try {
      const params = new URLSearchParams();
      Object.entries(hotelFilters).forEach(([k, v]) => {
        if (!v) return;
        params.set(k, k === "priceMax" ? String(etbToUsd(Number(v))) : v);
      });
      const res = await api.get(`/search/accommodations?${params}`);
      setResults(res.data.data as Listing[]);
    } catch {
      setResults([]);
      setSearchError(
        "We couldn’t load accommodations. Please try your search again.",
      );
    } finally {
      setSearching(false);
    }
  }

  async function searchTours(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSearching(true);
    setSearchError("");
    setHasSearched(true);
    try {
      const params = new URLSearchParams();
      Object.entries(tourFilters).forEach(([k, v]) => {
        if (!v) return;
        params.set(k, k === "budgetMax" ? String(etbToUsd(Number(v))) : v);
      });
      const res = await api.get(`/search/tours?${params}`);
      setResults(res.data.data as Listing[]);
    } catch {
      setResults([]);
      setSearchError("We couldn’t load tours. Please try your search again.");
    } finally {
      setSearching(false);
    }
  }

  async function searchTransport(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSearching(true);
    setSearchError("");
    setHasSearched(true);
    try {
      const params = new URLSearchParams();
      Object.entries(transportFilters).forEach(([k, v]) => {
        if (v) params.set(k, v);
      });
      const res = await api.get(`/search/transportation?${params}`);
      setResults(res.data.data as Listing[]);
    } catch {
      setResults([]);
      setSearchError(
        "We couldn’t load transport options. Please try your search again.",
      );
    } finally {
      setSearching(false);
    }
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
        error:
          (err as { response?: { data?: { error?: { message?: string } } } })
            ?.response?.data?.error?.message ?? "Booking failed.",
      }));
    }
  }

  const tabLabels: Record<Tab, string> = {
    hotels: "Hotels",
    tours: "Tours",
    transport: "Transport",
  };
  const locationContext =
    tab === "transport"
      ? [transportFilters.origin, transportFilters.destination]
          .filter(Boolean)
          .join(" → ")
      : tab === "hotels"
        ? hotelFilters.destination
        : tourFilters.destination;
  const sortedResults = [...results].sort((a, b) => {
    if (sortMode === "price-low") return a.price - b.price;
    if (sortMode === "price-high") return b.price - a.price;
    if (sortMode === "rating") return b.averageRating - a.averageRating;
    return 0;
  });
  const googleHotelsUrl = (() => {
    const queryParts = [
      `hotels in ${hotelFilters.destination.trim()} Ethiopia`,
    ];
    if (hotelFilters.checkIn)
      queryParts.push(`check-in ${hotelFilters.checkIn}`);
    if (hotelFilters.checkOut)
      queryParts.push(`check-out ${hotelFilters.checkOut}`);
    if (hotelFilters.guests) queryParts.push(`${hotelFilters.guests} guests`);
    return `https://www.google.com/search?${new URLSearchParams({ q: queryParts.join(" "), tbm: "lcl" }).toString()}`;
  })();

  const hotelFields: Array<{
    label: string;
    key: keyof typeof hotelFilters;
    type: "text" | "date" | "number";
  }> = [
    { label: "Destination", key: "destination", type: "text" },
    { label: "Check-in", key: "checkIn", type: "date" },
    { label: "Check-out", key: "checkOut", type: "date" },
    { label: "Guests", key: "guests", type: "number" },
    { label: "Maximum price (ETB)", key: "priceMax", type: "number" },
  ];
  const tourFields: Array<{
    label: string;
    key: keyof typeof tourFilters;
    type: "text" | "date" | "number";
  }> = [
    { label: "Destination", key: "destination", type: "text" },
    { label: "Date", key: "date", type: "date" },
    { label: "Maximum budget (ETB)", key: "budgetMax", type: "number" },
  ];
  const transportFields: Array<{
    label: string;
    key: keyof typeof transportFilters;
    type: "text" | "date";
  }> = [
    { label: "Origin", key: "origin", type: "text" },
    { label: "Destination", key: "destination", type: "text" },
    { label: "Date", key: "date", type: "date" },
  ];

  const serviceTabs: Tab[] = ["hotels", "tours", "transport"];

  function selectServiceTab(service: Tab) {
    setTab(service);
    setResults([]);
    setSearchError("");
    setHasSearched(false);
    setSortMode("recommended");
  }

  function handleServiceTabKeyDown(
    event: React.KeyboardEvent<HTMLButtonElement>,
    current: Tab,
  ) {
    const currentIndex = serviceTabs.indexOf(current);
    let nextIndex: number | null = null;

    if (event.key === "ArrowRight")
      nextIndex = (currentIndex + 1) % serviceTabs.length;
    if (event.key === "ArrowLeft")
      nextIndex = (currentIndex - 1 + serviceTabs.length) % serviceTabs.length;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = serviceTabs.length - 1;
    if (nextIndex === null) return;

    event.preventDefault();
    const nextTab = serviceTabs[nextIndex];
    selectServiceTab(nextTab);
    document.getElementById(`service-tab-${nextTab}`)?.focus();
  }

  return (
    <main className="tt-page">
      <header className="tt-page-head">
        <div className="tt-page-head__copy">
          <p className="tt-kicker">Explore Ethiopia</p>
          <h1 className="tt-title">Find your next experience</h1>
          <p className="tt-lead">
            Search trusted stays, local tours, and transport for the journey you
            have in mind.
          </p>
        </div>
        <span className="tt-badge">Travel services</span>
      </header>

      <section className="tt-card mb-7" aria-labelledby="place-lookup-title">
        <div className="tt-card__body">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="tt-kicker mb-1">Find a place</p>
              <h2 className="tt-card__title" id="place-lookup-title">
                Search Ethiopia’s destinations
              </h2>
              <p className="tt-card__copy">
                Matches update as you type from the live EthioTour destination
                catalogue.
              </p>
            </div>
            {placeQuery.trim().length > 0 && (
              <div className="flex flex-wrap gap-2">
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${placeQuery.trim()} Ethiopia`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tt-button tt-button--outline shrink-0"
                >
                  Google Maps <span aria-hidden="true">↗</span>
                </a>
                <a
                  href={`https://www.google.com/search?q=${encodeURIComponent(`${placeQuery.trim()} Ethiopia travel`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tt-button tt-button--outline shrink-0"
                >
                  Google Search <span aria-hidden="true">↗</span>
                </a>
              </div>
            )}
          </div>

          <label htmlFor="place-lookup" className="tt-label">
            Destination or place
          </label>
          <input
            id="place-lookup"
            type="search"
            value={placeQuery}
            onChange={(event) => setPlaceQuery(event.target.value)}
            placeholder="Try Lalibela, Axum, Simien Mountains…"
            className="tt-field"
            autoComplete="off"
            aria-describedby="place-search-status"
          />
          <p
            id="place-search-status"
            className="mt-2 text-xs text-[var(--muted)]"
            aria-live="polite"
          >
            {placeQuery.trim().length < 2
              ? "Type at least 2 characters to search destinations."
              : placeSearching
                ? "Searching destinations…"
                : `${placeResults.length} ${placeResults.length === 1 ? "place" : "places"} found`}
          </p>

          {placeError && (
            <p className="tt-alert mt-3" role="alert">
              {placeError}
            </p>
          )}

          {!placeSearching &&
            !placeError &&
            placeQuery.trim().length >= 2 &&
            placeResults.length === 0 && (
              <div className="mt-4 rounded-xl border border-[var(--line)] bg-[var(--surface-soft)] p-4 text-sm text-[var(--muted)]">
                No matching destination is in the EthioTour catalogue yet. Try
                another spelling or open the Google Maps search above.
              </div>
            )}

          {placeResults.length > 0 && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {placeResults.map((place) => (
                <article
                  key={place.id}
                  className="overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--surface)]"
                >
                  <Link
                    href={`/tourist/destinations/${place.id}`}
                    className="group block"
                  >
                    <div className="relative h-40 overflow-hidden bg-[var(--surface-soft)]">
                      <img
                        src={getDestinationImage(
                          place.name,
                          place.category,
                          place.images,
                        )}
                        alt={place.name}
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                        onError={(event) => {
                          const image = event.currentTarget;
                          if (image.dataset.fallbackApplied) {
                            image.style.visibility = "hidden";
                            return;
                          }
                          image.dataset.fallbackApplied = "true";
                          image.src = getLocalDestinationImage(
                            place.name,
                            place.category,
                          );
                        }}
                      />
                    </div>
                    <div className="p-4">
                      <p className="tt-kicker mb-1">
                        {place.region} · {place.category}
                      </p>
                      <h3 className="m-0 font-semibold text-[var(--text)]">
                        {place.name}
                      </h3>
                      {place.description && (
                        <p className="mt-2 line-clamp-2 text-sm leading-6 text-[var(--muted)]">
                          {place.description}
                        </p>
                      )}
                    </div>
                  </Link>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="tt-card mb-7" aria-labelledby="search-panel-title">
        <div className="tt-card__body">
          <div className="mb-5">
            <h2 className="tt-card__title" id="search-panel-title">
              What are you looking for?
            </h2>
            <p className="tt-card__copy">
              Choose a service and refine your search with the details that
              matter to you.
            </p>
          </div>

          <div
            className="mb-5 flex flex-wrap gap-2"
            role="tablist"
            aria-label="Service type"
          >
            {(["hotels", "tours", "transport"] as Tab[]).map((service) => (
              <button
                key={service}
                type="button"
                role="tab"
                id={`service-tab-${service}`}
                aria-selected={tab === service}
                aria-controls="service-search-panel"
                tabIndex={tab === service ? 0 : -1}
                onKeyDown={(event) => handleServiceTabKeyDown(event, service)}
                onClick={() => selectServiceTab(service)}
                className={`tt-chip ${tab === service ? "is-active" : ""}`}
              >
                {service === "hotels" ? "⌂" : service === "tours" ? "✦" : "↗"}{" "}
                {tabLabels[service]}
              </button>
            ))}
          </div>

          <div
            id="service-search-panel"
            role="tabpanel"
            aria-labelledby={`service-tab-${tab}`}
          >
            {tab === "hotels" && (
              <form
                onSubmit={searchHotels}
                className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-3"
                aria-label="Search accommodations"
              >
                {hotelFields.map(({ label, key, type }) => (
                  <div key={key}>
                    <label className="tt-label" htmlFor={`hotel-${key}`}>
                      {label}
                    </label>
                    <input
                      id={`hotel-${key}`}
                      type={type}
                      value={hotelFilters[key]}
                      onChange={(e) =>
                        setHotelFilters((filters) => ({
                          ...filters,
                          [key]: e.target.value,
                        }))
                      }
                      className="tt-field"
                    />
                  </div>
                ))}
                <button
                  type="submit"
                  disabled={searching}
                  className="tt-button tt-button--primary w-full sm:w-auto"
                >
                  {searching ? "Searching…" : "Search stays"}
                </button>
              </form>
            )}

            {tab === "tours" && (
              <form
                onSubmit={searchTours}
                className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-3"
                aria-label="Search tours"
              >
                {tourFields.map(({ label, key, type }) => (
                  <div key={key}>
                    <label className="tt-label" htmlFor={`tour-${key}`}>
                      {label}
                    </label>
                    <input
                      id={`tour-${key}`}
                      type={type}
                      value={tourFilters[key]}
                      onChange={(e) =>
                        setTourFilters((filters) => ({
                          ...filters,
                          [key]: e.target.value,
                        }))
                      }
                      className="tt-field"
                    />
                  </div>
                ))}
                <button
                  type="submit"
                  disabled={searching}
                  className="tt-button tt-button--primary w-full sm:w-auto"
                >
                  {searching ? "Searching…" : "Search tours"}
                </button>
              </form>
            )}

            {tab === "transport" && (
              <form
                onSubmit={searchTransport}
                className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-3"
                aria-label="Search transport"
              >
                {transportFields.map(({ label, key, type }) => (
                  <div key={key}>
                    <label className="tt-label" htmlFor={`transport-${key}`}>
                      {label}
                    </label>
                    <input
                      id={`transport-${key}`}
                      type={type}
                      value={transportFilters[key]}
                      onChange={(e) =>
                        setTransportFilters((filters) => ({
                          ...filters,
                          [key]: e.target.value,
                        }))
                      }
                      className="tt-field"
                    />
                  </div>
                ))}
                <button
                  type="submit"
                  disabled={searching}
                  className="tt-button tt-button--primary w-full sm:w-auto"
                >
                  {searching ? "Searching…" : "Search transport"}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      <section aria-labelledby="results-heading">
        {(hasSearched || results.length > 0) && (
          <div className="tt-row tt-row--between mb-4 flex-wrap">
            <div>
              <p className="tt-kicker mb-1">Your matches</p>
              <h2 className="tt-card__title" id="results-heading">
                {tabLabels[tab]} results
              </h2>
              <p className="mt-1 text-sm tt-muted" aria-live="polite">
                {searching
                  ? "Finding options…"
                  : `${results.length} ${results.length === 1 ? "option" : "options"} found`}
                {locationContext ? ` · ${locationContext}` : ""}
              </p>
            </div>
            {results.length > 0 && !searching && (
              <div className="flex items-center gap-2">
                <label
                  className="text-sm font-semibold tt-muted"
                  htmlFor="result-sort"
                >
                  Sort by
                </label>
                <select
                  id="result-sort"
                  className="tt-select w-auto min-w-44"
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as SortMode)}
                >
                  <option value="recommended">Recommended</option>
                  <option value="price-low">Price: low to high</option>
                  <option value="price-high">Price: high to low</option>
                  <option value="rating">Top rated</option>
                </select>
              </div>
            )}
            {tab === "hotels" && hotelFilters.destination.trim() && (
              <a
                href={googleHotelsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="tt-button tt-button--outline"
              >
                Search Google Hotels <span aria-hidden="true">↗</span>
              </a>
            )}
          </div>
        )}

        {searching && (
          <div
            className="tt-grid tt-grid--3"
            role="status"
            aria-label="Loading search results"
          >
            {[0, 1, 2].map((item) => (
              <div key={item} className="tt-skeleton h-72" aria-hidden="true" />
            ))}
            <span className="sr-only">Loading search results…</span>
          </div>
        )}

        {!searching && searchError && (
          <div className="tt-alert" role="alert">
            {searchError}
          </div>
        )}

        {!searching && !searchError && hasSearched && results.length === 0 && (
          <div className="tt-empty" role="status">
            <span className="tt-empty__icon" aria-hidden="true">
              ⌕
            </span>
            <h3>No EthioTour partner listings found</h3>
            <p>
              Try adjusting your destination, dates, or budget. You can also
              search Google for hotels in{" "}
              {hotelFilters.destination || "your destination"}.
            </p>
            {tab === "hotels" && hotelFilters.destination.trim() && (
              <a
                href={googleHotelsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="tt-button tt-button--primary mt-2"
              >
                Search Google Hotels <span aria-hidden="true">↗</span>
              </a>
            )}
          </div>
        )}

        {!searching && !searchError && !hasSearched && results.length === 0 && (
          <div className="tt-empty">
            <span className="tt-empty__icon" aria-hidden="true">
              ⌕
            </span>
            <h3>Start with a search</h3>
            <p>
              Set your preferences above to discover available{" "}
              {tabLabels[tab].toLowerCase()}.
            </p>
          </div>
        )}

        {!searching && results.length > 0 && (
          <div className="tt-grid tt-grid--3">
            {sortedResults.map((listing) => {
              const price = splitPrice(listing.price);
              return (
                <article
                  key={listing.id}
                  className="tt-card tt-card--interactive overflow-hidden tt-motion-item"
                >
                  <div className="relative h-52 bg-[var(--surface-soft)]">
                    <img
                      src={
                        listing.images[0] ||
                        getLocalDestinationImage(
                          locationContext || "Ethiopia",
                          tab === "hotels"
                            ? "city & culture"
                            : tab === "tours"
                              ? "nature & wildlife"
                              : "adventure & geology",
                        )
                      }
                      alt={listing.name}
                      loading="lazy"
                      className="tt-image h-full"
                      onError={(event) => {
                        const image = event.currentTarget;
                        if (image.dataset.fallbackApplied) {
                          image.style.visibility = "hidden";
                          return;
                        }
                        image.dataset.fallbackApplied = "true";
                        image.src = getLocalDestinationImage(
                          locationContext || "Ethiopia",
                          tab === "hotels"
                            ? "city & culture"
                            : tab === "tours"
                              ? "nature & wildlife"
                              : "adventure & geology",
                        );
                      }}
                    />
                    <span className="tt-badge absolute left-3 top-3">
                      {listing.category}
                    </span>
                  </div>
                  <div className="tt-card__body flex h-full flex-col">
                    <div className="mb-3 flex items-start justify-between gap-3">
                      <h3 className="tt-card__title">{listing.name}</h3>
                      <span
                        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-sm font-bold text-[var(--accent-strong)]"
                        aria-label={`Rated ${listing.averageRating.toFixed(1)} out of 5`}
                      >
                        <span className="text-[var(--gold)]" aria-hidden="true">
                          ★
                        </span>
                        {listing.averageRating.toFixed(1)}
                      </span>
                    </div>
                    <p className="mb-3 line-clamp-2 text-sm leading-6 tt-muted">
                      {listing.description}
                    </p>
                    {locationContext && (
                      <p className="mb-2 flex items-center gap-2 text-sm tt-muted">
                        <span aria-hidden="true">⌖</span>
                        <span>{locationContext}</span>
                      </p>
                    )}
                    <p className="mb-4 text-xs tt-muted">
                      Provided by{" "}
                      <span className="font-semibold text-[var(--text)]">
                        {listing.provider.businessName}
                      </span>
                    </p>
                    {listing.guideInfo && (
                      <p className="mb-4 text-xs tt-muted">
                        Guide: {listing.guideInfo.name} ·{" "}
                        {listing.guideInfo.languages.join(", ")}
                      </p>
                    )}
                    <div className="mt-auto flex items-end justify-between gap-3 border-t border-[var(--line)] pt-4">
                      <div>
                        <span className="block text-lg font-bold text-[var(--accent-strong)]">
                          {price.etb}
                        </span>
                        <span className="block text-xs tt-muted">
                          Approximate local-currency display
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setBooking((current) => ({
                            ...current,
                            listing,
                            success: false,
                            error: "",
                            startDate: "",
                            endDate: "",
                            guestCount: "1",
                          }))
                        }
                        className="tt-button tt-button--primary"
                      >
                        Book now
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {booking.listing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <section
            className="w-full max-w-md rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="booking-dialog-title"
          >
            <h2 className="mb-4 text-xl font-bold" id="booking-dialog-title">
              Book: {booking.listing.name}
            </h2>

            {booking.success ? (
              <div className="text-center" role="status">
                <p className="text-4xl" aria-hidden="true">
                  ✓
                </p>
                <p className="mt-2 font-medium">Booking request sent!</p>
                <p className="mt-1 text-sm tt-muted">
                  The provider will confirm shortly.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setBooking((current) => ({
                      ...current,
                      listing: null,
                      success: false,
                    }))
                  }
                  className="tt-button tt-button--primary mt-5"
                >
                  Done
                </button>
              </div>
            ) : (
              <>
                <div className="space-y-4">
                  <div>
                    <label className="tt-label" htmlFor="booking-start-date">
                      Start date
                    </label>
                    <input
                      id="booking-start-date"
                      type="date"
                      value={booking.startDate}
                      onChange={(e) =>
                        setBooking((current) => ({
                          ...current,
                          startDate: e.target.value,
                        }))
                      }
                      className="tt-field"
                    />
                  </div>
                  <div>
                    <label className="tt-label" htmlFor="booking-end-date">
                      End date
                    </label>
                    <input
                      id="booking-end-date"
                      type="date"
                      value={booking.endDate}
                      onChange={(e) =>
                        setBooking((current) => ({
                          ...current,
                          endDate: e.target.value,
                        }))
                      }
                      className="tt-field"
                    />
                  </div>
                  <div>
                    <label className="tt-label" htmlFor="booking-guests">
                      Guests
                    </label>
                    <input
                      id="booking-guests"
                      type="number"
                      min="1"
                      value={booking.guestCount}
                      onChange={(e) =>
                        setBooking((current) => ({
                          ...current,
                          guestCount: e.target.value,
                        }))
                      }
                      className="tt-field"
                    />
                  </div>
                  {booking.error && (
                    <p className="tt-alert" role="alert">
                      {booking.error}
                    </p>
                  )}
                </div>
                <div className="mt-5 flex gap-3">
                  <button
                    type="button"
                    onClick={confirmBooking}
                    disabled={booking.loading}
                    className="tt-button tt-button--primary flex-1"
                  >
                    {booking.loading ? "Booking…" : "Confirm"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setBooking((current) => ({ ...current, listing: null }))
                    }
                    className="tt-button tt-button--outline flex-1"
                  >
                    Cancel
                  </button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
