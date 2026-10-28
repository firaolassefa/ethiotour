"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import api from "@/lib/api";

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

export default function RecommendationsPage() {
  const [recs, setRecs] = useState<Recommendation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    void loadRecs();
  }, []);

  async function loadRecs() {
    setLoading(true);
    setError("");
    try {
      const res = await api.post("/ai/recommendations");
      setRecs(res.data.data as Recommendation[]);
    } catch {
      setError("Could not load recommendations. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleDismiss(destinationId: string) {
    try {
      await api.post(`/ai/recommendations/${destinationId}/dismiss`);
      setRecs((prev) => prev.filter((r) => r.destinationId !== destinationId));
    } catch {
      // silent
    }
  }

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">✨ For You</h1>
          <p className="mt-1 text-gray-500">AI-powered destination picks based on your profile</p>
        </div>
        <button
          onClick={loadRecs}
          disabled={loading}
          className="rounded-lg border border-primary-300 px-4 py-2 text-sm font-medium text-primary-600 hover:bg-primary-50 disabled:opacity-50"
        >
          🔄 Refresh
        </button>
      </div>

      {loading && (
        <div className="flex flex-col items-center py-16">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary-300 border-t-primary-600" />
          <p className="mt-4 text-gray-400">AI is generating recommendations…</p>
        </div>
      )}

      {error && (
        <div className="rounded-lg bg-red-50 p-4 text-center text-red-600">{error}</div>
      )}

      {!loading && !error && recs.length === 0 && (
        <div className="py-16 text-center">
          <p className="text-4xl">🗺️</p>
          <p className="mt-3 text-gray-400">No recommendations yet. Update your profile preferences to get started.</p>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {recs.map((rec) => (
          <div
            key={rec.destinationId}
            className="relative overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm"
          >
            <div className="h-40 bg-gradient-to-br from-primary-100 to-secondary-100">
              {rec.destination.images[0] ? (
                <img
                  src={rec.destination.images[0]}
                  alt={rec.destination.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-4xl">🏔️</div>
              )}
            </div>

            <div className="absolute right-3 top-3 rounded-full bg-white/90 px-2 py-0.5 text-xs font-semibold text-primary-700">
              {Math.round(rec.matchScore * 100)}% match
            </div>

            <div className="p-4">
              <h2 className="font-semibold text-gray-800">{rec.destination.name}</h2>
              <p className="text-sm text-gray-500">{rec.destination.region} · {rec.destination.category}</p>
              <p className="mt-2 text-sm text-gray-600 italic">"{rec.reason}"</p>

              <div className="mt-4 flex gap-2">
                <Link
                  href={`/tourist/destinations/${rec.destinationId}`}
                  className="flex-1 rounded-lg bg-primary-500 py-1.5 text-center text-sm font-medium text-white hover:bg-primary-600"
                >
                  View
                </Link>
                <button
                  onClick={() => handleDismiss(rec.destinationId)}
                  className="rounded-lg border border-gray-200 px-3 py-1.5 text-sm text-gray-500 hover:bg-gray-50"
                  aria-label="Dismiss"
                >
                  ✕
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
