"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import api from "@/lib/api";
import {
  getDestinationImage,
  getLocalDestinationImage,
} from "@/lib/destination-images";

interface Destination {
  id: string;
  name: string;
  description: string;
  category: string;
  region: string;
  activities?: string[];
  images: string[];
  averageRating: number;
  reviewCount: number;
}

function normalizeDestination(value: unknown): Destination | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Record<string, unknown>;
  if (typeof item.id !== "string" || typeof item.name !== "string") return null;
  return {
    id: item.id,
    name: item.name,
    description: typeof item.description === "string" ? item.description : "",
    category:
      typeof item.category === "string" && item.category.trim()
        ? item.category.trim()
        : "Other",
    region:
      typeof item.region === "string" && item.region.trim()
        ? item.region.trim()
        : "Ethiopia",
    activities: Array.isArray(item.activities)
      ? item.activities.filter(
          (activity): activity is string => typeof activity === "string",
        )
      : [],
    images: Array.isArray(item.images)
      ? item.images.filter(
          (image): image is string =>
            typeof image === "string" && image.length > 0,
        )
      : [],
    averageRating: Number.isFinite(Number(item.averageRating))
      ? Number(item.averageRating)
      : 0,
    reviewCount: Number.isFinite(Number(item.reviewCount))
      ? Number(item.reviewCount)
      : 0,
  };
}

export default function DestinationsPage() {
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [region, setRegion] = useState("All");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/destinations");
      const envelope = res.data as { data?: unknown; destinations?: unknown };
      const data = envelope?.data;
      const raw = Array.isArray(data)
        ? data
        : data &&
            typeof data === "object" &&
            Array.isArray((data as { destinations?: unknown }).destinations)
          ? (data as { destinations: unknown[] }).destinations
          : Array.isArray(envelope?.destinations)
            ? envelope.destinations
            : null;
      if (!raw)
        throw new Error("Destination API returned an unexpected response.");
      setDestinations(
        raw
          .map(normalizeDestination)
          .filter((item): item is Destination => item !== null),
      );
    } catch (cause) {
      const response =
        cause && typeof cause === "object"
          ? (cause as { response?: { status?: number } }).response
          : undefined;
      if (response) {
        const status = response.status;
        setError(
          `The destination API returned an error${status ? ` (${status})` : ""}. Check the backend logs and database, then retry.`,
        );
      } else if (cause && typeof cause === "object" && "request" in cause) {
        setError(
          "The destination API could not be reached. Check that the backend is running and NEXT_PUBLIC_API_URL points to it.",
        );
      } else {
        setError(
          "The destination service returned data in an unexpected format. Check the backend response, then retry.",
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setDebouncedSearch(searchTerm.trim().toLowerCase());
    }, 250);
    return () => window.clearTimeout(timeout);
  }, [searchTerm]);

  const categories = useMemo(
    () =>
      Array.from(
        new Set(
          destinations
            .map((destination) => destination.category.trim())
            .filter(Boolean),
        ),
      ).sort(),
    [destinations],
  );
  const regions = useMemo(
    () =>
      Array.from(
        new Set(
          destinations
            .map((destination) => destination.region.trim())
            .filter(Boolean),
        ),
      ).sort(),
    [destinations],
  );
  const filteredDestinations = useMemo(() => {
    return destinations.filter((destination) => {
      if (category !== "All" && destination.category !== category) return false;
      if (region !== "All" && destination.region !== region) return false;
      if (!debouncedSearch) return true;

      const searchableFields = [
        destination.name,
        destination.region,
        destination.category,
        destination.description,
        ...(destination.activities ?? []),
      ];
      return searchableFields.some((field) =>
        String(field ?? "")
          .toLowerCase()
          .includes(debouncedSearch),
      );
    });
  }, [destinations, category, region, debouncedSearch]);

  const resetFilters = () => {
    setSearchTerm("");
    setCategory("All");
    setRegion("All");
  };

  return (
    <main className="tt-page">
      <header className="tt-page-head mt-8">
        <div className="tt-page-head__copy">
          <p className="tt-kicker">The destination guide</p>
          <h1 id="destinations-title" className="tt-title">
            Explore Ethiopia
          </h1>
          <p className="tt-lead">
            Find your next stop among remarkable places, local cultures, and
            unforgettable scenery.
          </p>
        </div>
        <span className="tt-badge" aria-live="polite">
          {loading
            ? "Loading places…"
            : `${filteredDestinations.length} places to explore`}
        </span>
      </header>

      <section
        className="tt-card tt-card__body mb-7"
        aria-label="Filter destinations"
      >
        <div className="grid gap-5">
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_240px] md:items-end">
            <div>
              <label htmlFor="destination-search" className="tt-label">
                Search destinations
              </label>
              <input
                id="destination-search"
                type="search"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Try a place, region, or experience…"
                className="tt-field"
                autoComplete="off"
              />
            </div>
            <div>
              <label htmlFor="destination-region" className="tt-label">
                Region
              </label>
              <select
                id="destination-region"
                value={region}
                onChange={(event) => setRegion(event.target.value)}
                className="tt-select"
              >
                <option value="All">All regions</option>
                {regions.map((item) => (
                  <option key={item} value={item}>
                    {item === "All" ? "All regions" : item}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <fieldset className="min-w-0">
            <legend className="tt-label">Choose an experience</legend>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={category === "All"}
                onClick={() => setCategory("All")}
                className={`tt-chip${category === "All" ? " is-active" : ""}`}
              >
                All experiences
              </button>
              {categories.map((item) => (
                <button
                  key={item}
                  type="button"
                  aria-pressed={category === item}
                  onClick={() => setCategory(item)}
                  className={`tt-chip${category === item ? " is-active" : ""}`}
                >
                  {item}
                </button>
              ))}
              {loading && (
                <span className="text-sm text-[var(--muted)]">
                  Loading experiences…
                </span>
              )}
              {!loading && destinations.length === 0 && !error && (
                <span className="text-sm text-[var(--muted)]">
                  No active destinations are published yet. Add them in Admin or
                  seed your local development database.
                </span>
              )}
              {!loading &&
                destinations.length > 0 &&
                categories.length === 0 && (
                  <span className="text-sm text-[var(--muted)]">
                    Destinations have no experience categories yet.
                  </span>
                )}
            </div>
          </fieldset>
        </div>
      </section>

      {error && (
        <div
          className="tt-alert mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
          role="alert"
        >
          <span>{error}</span>
          <button
            type="button"
            className="tt-button tt-button--outline"
            onClick={() => void load()}
          >
            Try again
          </button>
        </div>
      )}

      {loading ? (
        <div
          className="tt-grid tt-grid--3"
          role="status"
          aria-label="Loading destinations"
        >
          {Array.from({ length: 6 }, (_, index) => (
            <div
              key={index}
              className="tt-card overflow-hidden"
              aria-hidden="true"
            >
              <div className="tt-skeleton h-56 rounded-none" />
              <div className="grid gap-3 p-5">
                <div className="tt-skeleton h-5 w-2/3" />
                <div className="tt-skeleton h-4 w-full" />
                <div className="tt-skeleton h-4 w-4/5" />
              </div>
            </div>
          ))}
          <span className="sr-only">Loading destinations…</span>
        </div>
      ) : error && destinations.length === 0 ? (
        <section className="tt-empty" aria-labelledby="destination-error-title">
          <div className="tt-empty__icon" aria-hidden="true">
            !
          </div>
          <h2 id="destination-error-title">
            Destinations are temporarily unavailable
          </h2>
          <p>{error}</p>
          <button
            type="button"
            className="tt-button tt-button--primary"
            onClick={() => void load()}
          >
            Retry loading
          </button>
        </section>
      ) : destinations.length === 0 ? (
        <section
          className="tt-empty"
          aria-labelledby="destination-catalog-empty-title"
        >
          <div className="tt-empty__icon" aria-hidden="true">
            ◈
          </div>
          <h2 id="destination-catalog-empty-title">
            The destination catalog is empty
          </h2>
          <p>
            The API is connected, but it returned no active destinations. In
            local development, seed the database or publish destinations from
            the Admin area.
          </p>
          <button
            type="button"
            className="tt-button tt-button--primary"
            onClick={() => void load()}
          >
            Refresh catalog
          </button>
        </section>
      ) : filteredDestinations.length === 0 ? (
        <section className="tt-empty" aria-labelledby="destination-empty-title">
          <div className="tt-empty__icon" aria-hidden="true">
            ⌕
          </div>
          <h2 id="destination-empty-title">
            No destinations match those filters
          </h2>
          <p>Try another search or explore all regions and experiences.</p>
          <button
            type="button"
            className="tt-button tt-button--outline"
            onClick={resetFilters}
          >
            Clear filters
          </button>
        </section>
      ) : (
        <div className="tt-grid tt-grid--3" aria-label="Destinations">
          {filteredDestinations.map((destination) => (
            <Link
              key={destination.id}
              href={`/tourist/destinations/${destination.id}`}
              className="tt-card tt-card--interactive group overflow-hidden no-underline"
            >
              <div className="relative aspect-[4/3] overflow-hidden bg-[var(--surface-soft)]">
                <img
                  src={getDestinationImage(
                    destination.name,
                    destination.category,
                    destination.images,
                  )}
                  alt={destination.name}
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
                      destination.name,
                      destination.category,
                    );
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/5 to-black/20" />
                <span className="tt-badge absolute left-4 top-4 border-white/30 bg-black/35 text-white backdrop-blur-sm">
                  {destination.category}
                </span>
                {destination.averageRating > 0 && (
                  <span className="absolute right-4 top-4 rounded-full border border-white/25 bg-black/40 px-2.5 py-1.5 text-xs font-semibold text-white backdrop-blur-sm">
                    <span aria-hidden="true" className="mr-1 text-amber-300">
                      ★
                    </span>
                    <span
                      aria-label={`${destination.averageRating.toFixed(1)} out of 5 stars`}
                    >
                      {destination.averageRating.toFixed(1)}
                    </span>
                  </span>
                )}
                <h3 className="absolute bottom-4 left-5 right-5 font-serif text-2xl font-semibold leading-tight text-white drop-shadow sm:text-[26px]">
                  {destination.name}
                </h3>
              </div>
              <div className="tt-card__body">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="tt-badge">{destination.region}</span>
                  <span className="text-xs text-[var(--muted)]">
                    {destination.reviewCount}{" "}
                    {destination.reviewCount === 1 ? "review" : "reviews"}
                  </span>
                </div>
                <p className="tt-card__copy mt-3 line-clamp-3">
                  {destination.description}
                </p>
                <div className="mt-5 flex items-center justify-between border-t border-[var(--line)] pt-4">
                  <span className="text-xs font-semibold text-[var(--accent-strong)]">
                    Discover this place
                  </span>
                  <span
                    aria-hidden="true"
                    className="text-lg text-[var(--accent-strong)] transition-transform group-hover:translate-x-1"
                  >
                    →
                  </span>
                  <span className="sr-only">
                    View details for {destination.name}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
