"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import api from "@/lib/api";
import { getLocalDestinationImage } from "@/lib/destination-images";

interface Recommendation {
  destinationId: string;
  reason: string;
  matchScore: number;
  destination: {
    id: string;
    name: string;
    region: string;
    category: string;
    images: string[];
  };
}

const ALL_CATEGORIES = "All places";

function isRecommendation(value: unknown): value is Recommendation {
  if (!value || typeof value !== "object") return false;

  const item = value as Partial<Recommendation>;
  const destination = item.destination;
  return (
    typeof item.destinationId === "string" &&
    typeof item.reason === "string" &&
    typeof item.matchScore === "number" &&
    Number.isFinite(item.matchScore) &&
    item.matchScore >= 0 &&
    item.matchScore <= 1 &&
    !!destination &&
    typeof destination === "object" &&
    typeof destination.id === "string" &&
    destination.id === item.destinationId &&
    typeof destination.name === "string" &&
    typeof destination.region === "string" &&
    typeof destination.category === "string" &&
    Array.isArray(destination.images) &&
    destination.images.every((image) => typeof image === "string")
  );
}

export default function RecommendationsPage() {
  const [recs, setRecs] = useState<Recommendation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedCategory, setSelectedCategory] = useState(ALL_CATEGORIES);
  const [dismissingIds, setDismissingIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [dismissErrors, setDismissErrors] = useState<Record<string, string>>(
    {},
  );
  const requestId = useRef(0);

  const loadRecs = useCallback(async () => {
    const currentRequest = ++requestId.current;
    setLoading(true);
    setError("");
    try {
      const res = await api.post("/ai/recommendations");
      const data: unknown = res.data?.data;
      if (!Array.isArray(data) || !data.every(isRecommendation)) {
        throw new Error("Unexpected recommendations response");
      }
      if (requestId.current !== currentRequest) return;
      setRecs(data);
      setSelectedCategory(ALL_CATEGORIES);
    } catch {
      if (requestId.current === currentRequest) {
        setError(
          "Could not load recommendations. Check your connection and try again.",
        );
      }
    } finally {
      if (requestId.current === currentRequest) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRecs();
    return () => {
      requestId.current += 1;
    };
  }, [loadRecs]);

  async function handleDismiss(destinationId: string) {
    if (dismissingIds.has(destinationId)) return;
    setDismissingIds((current) => new Set(current).add(destinationId));
    setDismissErrors((current) => {
      const next = { ...current };
      delete next[destinationId];
      return next;
    });
    try {
      await api.post(`/ai/recommendations/${destinationId}/dismiss`);
      setRecs((current) =>
        current.filter((rec) => rec.destinationId !== destinationId),
      );
    } catch {
      setDismissErrors((current) => ({
        ...current,
        [destinationId]:
          "Couldn’t dismiss this recommendation. Please try again.",
      }));
    } finally {
      setDismissingIds((current) => {
        const next = new Set(current);
        next.delete(destinationId);
        return next;
      });
    }
  }

  const categories = useMemo(
    () =>
      Array.from(
        new Set(recs.map((rec) => rec.destination.category).filter(Boolean)),
      ),
    [recs],
  );
  const visibleRecs = useMemo(
    () =>
      selectedCategory === ALL_CATEGORIES
        ? recs
        : recs.filter((rec) => rec.destination.category === selectedCategory),
    [recs, selectedCategory],
  );

  return (
    <main className="tt-page" aria-busy={loading}>
      <header className="tt-page-head">
        <div className="tt-page-head__copy">
          <p className="tt-kicker">Your Ethiopia, thoughtfully matched</p>
          <h1 className="tt-title">A little inspiration, just for you</h1>
          <p className="tt-lead">
            Discover places selected around your travel profile, with a few good
            reasons to make each one your next stop.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadRecs()}
          disabled={loading}
          className="tt-button tt-button--outline shrink-0"
        >
          <span aria-hidden="true">↻</span>
          {loading ? "Finding places…" : "Refresh picks"}
        </button>
      </header>

      <section
        className="mb-7 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 shadow-sm sm:flex sm:items-center sm:justify-between sm:gap-5 sm:p-5"
        aria-label="How recommendations are personalized"
      >
        <div className="flex items-start gap-3">
          <span
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[var(--accent-soft)] text-xl text-[var(--accent-strong)]"
            aria-hidden="true"
          >
            ✳
          </span>
          <div>
            <p className="m-0 text-sm font-semibold text-[var(--text)]">
              Made around what moves you
            </p>
            <p className="mt-1 mb-0 max-w-2xl text-xs leading-6 text-[var(--muted)]">
              Your recommendations reflect your travel profile. Match scores
              offer a quick guide; each note explains why a place may suit your
              trip.
            </p>
          </div>
        </div>
        <span className="tt-badge mt-3 shrink-0 sm:mt-0">
          Personalized discovery
        </span>
      </section>

      {!loading && !error && recs.length > 0 && (
        <section
          className="mb-6"
          aria-label="Filter recommendations by category"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="tt-kicker mb-1">The shortlist</p>
              <h2 className="m-0 font-[var(--font-display)] text-xl font-semibold text-[var(--text)]">
                {visibleRecs.length}{" "}
                {visibleRecs.length === 1 ? "place" : "places"} to explore
              </h2>
            </div>
            <div
              className="flex flex-wrap gap-2"
              role="group"
              aria-label="Choose a destination category"
            >
              {[ALL_CATEGORIES, ...categories].map((category) => (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  aria-pressed={selectedCategory === category}
                  className={`tt-chip${selectedCategory === category ? " is-active" : ""}`}
                >
                  {category}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {loading && (
        <section aria-label="Loading recommendations" aria-live="polite">
          <div className="mb-4 flex items-center gap-3 text-sm text-[var(--muted)]">
            <span
              className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--line)] border-t-[var(--accent)]"
              aria-hidden="true"
            />
            Finding places that fit your travel style…
          </div>
          <div className="tt-grid tt-grid--3" aria-hidden="true">
            {[0, 1, 2].map((item) => (
              <div key={item} className="tt-skeleton h-[360px]" />
            ))}
          </div>
        </section>
      )}

      {!loading && error && (
        <section className="tt-empty" role="alert" aria-live="assertive">
          <div className="tt-empty__icon" aria-hidden="true">
            ↻
          </div>
          <h2>We couldn’t bring up your picks</h2>
          <p>{error}</p>
          <button
            type="button"
            onClick={() => void loadRecs()}
            className="tt-button tt-button--primary"
          >
            Try again
          </button>
        </section>
      )}

      {!loading && !error && recs.length === 0 && (
        <section className="tt-empty" aria-live="polite">
          <div className="tt-empty__icon" aria-hidden="true">
            ⌖
          </div>
          <h2>Your next discovery is on its way</h2>
          <p>
            No recommendations yet. Update your profile preferences to get
            started, or check again for fresh inspiration.
          </p>
          <button
            type="button"
            onClick={() => void loadRecs()}
            className="tt-button tt-button--outline"
          >
            Refresh recommendations
          </button>
        </section>
      )}

      {!loading && !error && recs.length > 0 && visibleRecs.length === 0 && (
        <section className="tt-empty" aria-live="polite">
          <div className="tt-empty__icon" aria-hidden="true">
            ⌕
          </div>
          <h2>No places in this category yet</h2>
          <p>
            Choose another category to browse the recommendations already
            selected for you.
          </p>
          <button
            type="button"
            onClick={() => setSelectedCategory(ALL_CATEGORIES)}
            className="tt-button tt-button--outline"
          >
            Show all places
          </button>
        </section>
      )}

      {!loading && !error && visibleRecs.length > 0 && (
        <section
          className="tt-grid tt-grid--3"
          aria-label="Personalized destinations"
          aria-live="polite"
        >
          {visibleRecs.map((rec, index) => (
            <article
              key={rec.destinationId}
              className={`tt-card tt-card--interactive tt-motion-item overflow-hidden ${index === 0 ? "lg:col-span-2" : ""}`}
              style={{ animationDelay: `${Math.min(index, 5) * 70}ms` }}
            >
              <div
                className={`relative overflow-hidden bg-[var(--surface-soft)] ${index === 0 ? "h-64 sm:h-72" : "h-52"}`}
              >
                <img
                  src={getLocalDestinationImage(
                    rec.destination.name,
                    rec.destination.category,
                  )}
                  alt={rec.destination.name}
                  loading="lazy"
                  className="tt-image h-full transition-transform duration-700 hover:scale-105"
                  onError={(event) => {
                    const image = event.currentTarget;
                    if (image.dataset.fallbackApplied) {
                      image.style.visibility = "hidden";
                      return;
                    }
                    image.dataset.fallbackApplied = "true";
                    image.src = getLocalDestinationImage(
                      rec.destination.name,
                      rec.destination.category,
                    );
                  }}
                />
                <span className="absolute left-4 top-4 rounded-full border border-white/50 bg-[var(--surface)]/90 px-3 py-1.5 text-[11px] font-bold text-[var(--accent-strong)] shadow-sm backdrop-blur">
                  {Math.round(rec.matchScore * 100)}% match
                </span>
                {rec.destination.category && (
                  <span className="absolute bottom-4 left-4 rounded-full bg-black/45 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-white backdrop-blur-sm">
                    {rec.destination.category}
                  </span>
                )}
              </div>

              <div className="tt-card__body">
                <p className="tt-kicker mb-2">{rec.destination.region}</p>
                <div className="flex items-start justify-between gap-3">
                  <h2 className="tt-card__title">{rec.destination.name}</h2>
                  <span
                    className="shrink-0 text-lg text-[var(--gold)]"
                    aria-hidden="true"
                  >
                    ✳
                  </span>
                </div>
                <blockquote className="mt-3 mb-0 border-l-2 border-[var(--terracotta)] pl-3 text-sm leading-6 text-[var(--muted)]">
                  {rec.reason}
                </blockquote>
                <div className="mt-5 flex flex-wrap items-center gap-2">
                  <Link
                    href={`/tourist/destinations/${rec.destinationId}`}
                    className="tt-button tt-button--primary min-w-0 flex-1"
                  >
                    Explore destination <span aria-hidden="true">↗</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => void handleDismiss(rec.destinationId)}
                    disabled={dismissingIds.has(rec.destinationId)}
                    className="tt-button tt-button--outline shrink-0"
                    aria-label={`Dismiss ${rec.destination.name} recommendation`}
                    title={
                      dismissingIds.has(rec.destinationId)
                        ? "Dismissing recommendation"
                        : "Dismiss recommendation"
                    }
                  >
                    <span aria-hidden="true">
                      {dismissingIds.has(rec.destinationId) ? "…" : "×"}
                    </span>
                  </button>
                </div>
                {dismissErrors[rec.destinationId] && (
                  <p
                    className="mb-0 mt-2 text-xs text-[var(--terracotta)]"
                    role="alert"
                  >
                    {dismissErrors[rec.destinationId]}
                  </p>
                )}
              </div>
            </article>
          ))}
        </section>
      )}
    </main>
  );
}
