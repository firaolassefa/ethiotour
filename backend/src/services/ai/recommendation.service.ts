/**
 * AI Recommendation service.
 *
 * Fetches tourist profile + booking history + active destinations,
 * builds a GPT-4 prompt, parses recommendations, filters dismissed ones,
 * persists to RecommendationLog, and returns the top 5.
 */

import OpenAI from "openai";
import { prisma } from "../../lib/prisma";
import { env } from "../../env";

const openai = new OpenAI({ apiKey: env.OPENAI_API_KEY });

const TIMEOUT_MS = 4500;

export interface RecommendationItem {
  destinationId: string;
  reason: string;
  matchScore: number;
}

// ─── Fallback: keyword-based scoring without OpenAI ──────────────────────────

function buildFallbackRecommendations(
  tourist: { preferredActivities: string[]; preferredDestinations: string[]; budgetMin: number | null; budgetMax: number | null },
  destinations: Array<{ id: string; name: string; category: string; region: string; activities: string[] }>
): RecommendationItem[] {
  const prefs = tourist.preferredActivities.map((a) => a.toLowerCase());
  const prefDests = tourist.preferredDestinations.map((d) => d.toLowerCase());

  const scored = destinations.map((dest) => {
    let score = 0.3; // base score

    // Boost for preferred destinations by name
    if (prefDests.some((p) => dest.name.toLowerCase().includes(p) || p.includes(dest.name.toLowerCase()))) {
      score += 0.4;
    }

    // Boost for activity overlap
    const activityOverlap = dest.activities.filter((a) =>
      prefs.some((p) => a.toLowerCase().includes(p) || p.includes(a.toLowerCase()))
    ).length;
    score += Math.min(activityOverlap * 0.1, 0.3);

    const reasons: string[] = [];
    if (dest.category === "Cultural & Historical") reasons.push("rich cultural heritage");
    if (dest.category === "Nature & Wildlife") reasons.push("stunning natural landscapes");
    if (dest.category === "Adventure & Geology") reasons.push("unique geological wonders");
    if (dest.category === "Cultural & Tribal") reasons.push("authentic tribal experiences");

    const reason = `${dest.name} offers ${reasons.join(" and ") || "exceptional experiences"} in ${dest.region} — a top pick for your travel style.`;

    return { destinationId: dest.id, reason, matchScore: Math.min(score, 1) };
  });

  return scored
    .sort((a, b) => b.matchScore - a.matchScore)
    .slice(0, 5);
}

// ─── getRecommendations ────────────────────────────────────────────────────────

export async function getRecommendations(touristId: string): Promise<
  Array<RecommendationItem & { destination: unknown }>
> {
  // Load tourist profile
  const tourist = await prisma.tourist.findUnique({
    where: { id: touristId },
  });

  if (!tourist) {
    throw Object.assign(new Error("Tourist not found."), {
      code: "NOT_FOUND",
      status: 404,
    });
  }

  // Load booking history
  const bookings = await prisma.booking.findMany({
    where: { touristId },
    include: { listing: { select: { name: true, category: true, destinationId: true } } },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  // Load active destinations
  const destinations = await prisma.destination.findMany({
    where: { isActive: true },
  });

  // Load dismissed destination IDs
  const dismissed = await prisma.recommendationLog.findMany({
    where: { touristId, dismissed: true },
    select: { destinationId: true },
  });
  const dismissedIds = new Set(dismissed.map((d) => d.destinationId));

  // Filter out dismissed destinations from the catalog
  const availableDestinations = destinations.filter((d) => !dismissedIds.has(d.id));

  if (availableDestinations.length === 0) {
    return [];
  }

  const systemPrompt = `You are an Ethiopian tourism recommendation engine.
Given a tourist's profile and history, return a JSON array of destination recommendations.
Each item must have: { "destinationId": string, "reason": string, "matchScore": number (0-1) }.
Only recommend destinations from the provided destination list.
Return top 5 recommendations. Respond with valid JSON array only.`;

  const userPrompt = `Tourist profile: ${JSON.stringify({
    name: tourist.name,
    age: tourist.age,
    preferredActivities: tourist.preferredActivities,
    budgetMin: tourist.budgetMin,
    budgetMax: tourist.budgetMax,
    preferredDestinations: tourist.preferredDestinations,
  })}

Available destinations: ${JSON.stringify(
    availableDestinations.map((d) => ({
      id: d.id,
      name: d.name,
      category: d.category,
      region: d.region,
      activities: d.activities,
    }))
  )}

Booking history: ${JSON.stringify(
    bookings.map((b) => ({
      listing: b.listing.name,
      category: b.listing.category,
    }))
  )}

Return top 5 recommendations as JSON array.`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let parsed: RecommendationItem[];

  // Use fallback scoring if OpenAI key is missing/placeholder
  const apiKey = env.OPENAI_API_KEY;
  if (!apiKey || apiKey === "..." || apiKey.length < 20) {
    clearTimeout(timer);
    parsed = buildFallbackRecommendations(tourist, availableDestinations);
  } else {
    try {
      const response = await openai.chat.completions.create(
        {
          model: "gpt-4",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          temperature: 0.7,
        },
        { signal: controller.signal }
      );

      clearTimeout(timer);
      const raw = response.choices[0]?.message?.content ?? "[]";
      const cleaned = raw.replace(/```(?:json)?\n?/g, "").trim();
      parsed = JSON.parse(cleaned) as RecommendationItem[];
    } catch {
      clearTimeout(timer);
      parsed = buildFallbackRecommendations(tourist, availableDestinations);
    }
  }

  // Filter to valid destination IDs and not dismissed
  const destMap = new Map(destinations.map((d) => [d.id, d]));
  const valid = parsed.filter(
    (r) => destMap.has(r.destinationId) && !dismissedIds.has(r.destinationId)
  );

  // Persist to RecommendationLog — skip if already exists
  for (const rec of valid) {
    const existing = await prisma.recommendationLog.findFirst({
      where: { touristId, destinationId: rec.destinationId },
    });
    if (!existing) {
      await prisma.recommendationLog.create({
        data: { touristId, destinationId: rec.destinationId, dismissed: false },
      });
    }
  }

  return valid.slice(0, 5).map((r) => ({
    ...r,
    destination: destMap.get(r.destinationId),
  }));
}
