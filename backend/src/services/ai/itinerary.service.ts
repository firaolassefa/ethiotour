/**
 * AI Itinerary service.
 *
 * Generates, modifies, and saves travel itineraries using GPT-4.
 */

import OpenAI from "openai";
import { prisma } from "../../lib/prisma";
import { env } from "../../env";

const openai = new OpenAI({ apiKey: env.OPENAI_API_KEY });

const TIMEOUT_MS = 4500;

// ─── Types ─────────────────────────────────────────────────────────────────────

export interface ItineraryDay {
  day: number;
  activities: string[];
  accommodation: string;
  estimatedCost: number;
  notes: string;
}

export interface ItineraryData {
  days: ItineraryDay[];
  totalEstimatedCost: number;
}

export interface GenerateParams {
  destination: string;
  startDate: string;
  durationDays: number;
  budget: number;
  interests: string[];
}

// ─── generateItinerary ────────────────────────────────────────────────────────

export async function generateItinerary(params: GenerateParams): Promise<ItineraryData> {
  const { destination, startDate, durationDays, budget, interests } = params;

  const systemPrompt = `You are an Ethiopian travel itinerary planner.
Generate a detailed day-by-day itinerary as JSON.
Schema: { "days": [{ "day": number, "activities": string[], "accommodation": string, "estimatedCost": number, "notes": string }], "totalEstimatedCost": number }
The totalEstimatedCost MUST NOT exceed the budget of ${budget}.
The itinerary MUST have exactly ${durationDays} day entries.
Each day must have non-empty activities array, a non-empty accommodation string, and a non-negative estimatedCost.
Respond with valid JSON only.`;

  const userPrompt = `Plan a ${durationDays}-day trip to ${destination}, Ethiopia.
Starting date: ${startDate}
Budget: USD ${budget}
Interests: ${interests.join(", ")}

Return a complete day-by-day itinerary as JSON.`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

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

    const raw = response.choices[0]?.message?.content ?? "{}";
    const cleaned = raw.replace(/```(?:json)?\n?/g, "").trim();
    const parsed = JSON.parse(cleaned) as ItineraryData;

    // Validate budget constraint
    if (parsed.totalEstimatedCost > budget) {
      parsed.totalEstimatedCost = budget;
    }

    // Validate day count
    if (!Array.isArray(parsed.days) || parsed.days.length !== durationDays) {
      throw new Error("Generated itinerary has incorrect number of days.");
    }

    return parsed;
  } catch (err) {
    clearTimeout(timer);
    if (err instanceof SyntaxError) {
      throw Object.assign(new Error("Failed to parse AI itinerary response."), {
        code: "AI_TIMEOUT",
        status: 503,
      });
    }
    throw Object.assign(new Error("AI itinerary generation failed."), {
      code: "AI_TIMEOUT",
      status: 503,
    });
  }
}

// ─── modifyItinerary ──────────────────────────────────────────────────────────

export async function modifyItinerary(
  itineraryId: string,
  dayIndex: number,
  instruction: string
): Promise<ItineraryData> {
  const itinerary = await prisma.itinerary.findUnique({
    where: { id: itineraryId },
  });

  if (!itinerary) {
    throw Object.assign(new Error("Itinerary not found."), {
      code: "NOT_FOUND",
      status: 404,
    });
  }

  const systemPrompt = `You are an Ethiopian travel itinerary modifier.
Given an existing itinerary and a modification instruction, return the updated itinerary as JSON.
Schema: { "days": [{ "day": number, "activities": string[], "accommodation": string, "estimatedCost": number, "notes": string }], "totalEstimatedCost": number }
The modified itinerary MUST have exactly ${itinerary.durationDays} day entries.
totalEstimatedCost must equal the sum of all daily estimatedCost values.
Respond with valid JSON only.`;

  const userPrompt = `Existing itinerary: ${JSON.stringify(itinerary.days)}
Modification: ${instruction} (for day ${dayIndex + 1})

Return the complete updated itinerary as JSON.`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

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

    const raw = response.choices[0]?.message?.content ?? "{}";
    const cleaned = raw.replace(/```(?:json)?\n?/g, "").trim();
    const parsed = JSON.parse(cleaned) as ItineraryData;

    // Recalculate total cost from daily costs
    const sum = parsed.days.reduce((acc, day) => acc + (day.estimatedCost ?? 0), 0);
    parsed.totalEstimatedCost = Math.round(sum * 100) / 100;

    return parsed;
  } catch {
    clearTimeout(timer);
    throw Object.assign(new Error("AI itinerary modification failed."), {
      code: "AI_TIMEOUT",
      status: 503,
    });
  }
}

// ─── saveItinerary ────────────────────────────────────────────────────────────

export async function saveItinerary(
  touristId: string,
  data: {
    destination: string;
    startDate: string;
    durationDays: number;
    budget: number;
    days: ItineraryDay[];
    totalEstimatedCost: number;
  }
) {
  const itinerary = await prisma.itinerary.create({
    data: {
      touristId,
      destination: data.destination,
      startDate: new Date(data.startDate),
      durationDays: data.durationDays,
      budget: data.budget,
      totalEstimatedCost: data.totalEstimatedCost,
      days: data.days as unknown as import("@prisma/client").Prisma.InputJsonValue,
    },
  });

  return itinerary;
}
