"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import api from "@/lib/api";

interface Destination {
  id: string;
  name: string;
  description: string;
  category: string;
  region: string;
  images: string[];
  averageRating: number;
  reviewCount: number;
}

const CATEGORIES = [
  "All",
  "Cultural & Historical",
  "Nature & Wildlife",
  "Adventure & Geology",
  "Cultural & Tribal",
];

const REGIONS = ["All", "Amhara", "Tigray", "Afar", "Southern Nations", "Oromia"];

// Fallback image per category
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

function getImage(d: Destination): string {
  if (d.images && d.images.length > 0 && d.images[0].startsWith("http")) {
    return d.images[0];
  }
  return CATEGORY_FALLBACK[d.category] ?? "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6e/Lalibela_Ethiopia.jpg/1200px-Lalibela_Ethiopia.jpg";
}

export default function DestinationsPage() {
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("All");
  const [region, setRegion] = useState("All");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      if (category !== "All") params.set("category", category);
      if (region !== "All") params.set("region", region);
      const res = await api.get(`/destinations?${params.toString()}`);
      setDestinations(res.data.data as Destination[]);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, [q, category, region]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero Banner */}
      <div className="relative h-52 overflow-hidden bg-gray-900">
        <img
          src="https://upload.wikimedia.org/wikipedia/commons/thumb/3/3a/Simien_mountains_Gelada.jpg/1200px-Simien_mountains_Gelada.jpg"
          alt="Ethiopia"
          className="h-full w-full object-cover opacity-50"
        />
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
          <h1 className="text-4xl font-extrabold text-white drop-shadow">
            Explore Ethiopia
          </h1>
          <p className="mt-2 text-white/80 text-lg">
            Discover {destinations.length > 0 ? destinations.length : "iconic"} breathtaking destinations
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8">
        {/* Filters */}
        <div className="mb-6 rounded-2xl bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-4 md:flex-row">
            {/* Search */}
            <div className="relative flex-1">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">🔍</span>
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search destinations…"
                className="w-full rounded-xl border border-gray-200 bg-gray-50 pl-9 pr-4 py-2.5 text-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-100"
              />
            </div>

            {/* Category filter */}
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  onClick={() => setCategory(c)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    category === c
                      ? "bg-primary-500 text-white shadow-sm"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>

            {/* Region filter */}
            <select
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm text-gray-700 focus:border-primary-500 focus:outline-none"
            >
              {REGIONS.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Grid */}
        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-72 animate-pulse rounded-2xl bg-gray-200" />
            ))}
          </div>
        ) : destinations.length === 0 ? (
          <div className="flex flex-col items-center py-24 text-center">
            <span className="text-6xl">🏔️</span>
            <p className="mt-4 text-lg font-semibold text-gray-700">No destinations found</p>
            <p className="text-sm text-gray-400">Try adjusting your filters.</p>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {destinations.map((d) => (
              <Link
                key={d.id}
                href={`/tourist/destinations/${d.id}`}
                className="group relative overflow-hidden rounded-2xl bg-white shadow-sm transition hover:shadow-lg"
              >
                {/* Image */}
                <div className="relative h-52 overflow-hidden">
                  <img
                    src={getImage(d)}
                    alt={d.name}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-110"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src =
                        CATEGORY_FALLBACK[d.category] ??
                        "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6e/Lalibela_Ethiopia.jpg/1200px-Lalibela_Ethiopia.jpg";
                    }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
                  <span className="absolute top-3 left-3 rounded-full bg-black/40 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm">
                    {d.category}
                  </span>
                  {d.averageRating > 0 && (
                    <span className="absolute top-3 right-3 flex items-center gap-1 rounded-full bg-black/40 px-2.5 py-1 text-xs font-medium text-yellow-300 backdrop-blur-sm">
                      ★ {d.averageRating.toFixed(1)}
                    </span>
                  )}
                </div>

                {/* Content */}
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-base font-bold text-gray-900 group-hover:text-primary-600 transition">
                      {d.name}
                    </h2>
                    <span className="flex-shrink-0 rounded-full bg-secondary-50 px-2 py-0.5 text-xs text-secondary-700">
                      {d.region}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm text-gray-500 line-clamp-2">
                    {d.description}
                  </p>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-xs text-gray-400">
                      {d.reviewCount} review{d.reviewCount !== 1 ? "s" : ""}
                    </span>
                    <span className="text-xs font-semibold text-primary-600 group-hover:underline">
                      View details →
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
