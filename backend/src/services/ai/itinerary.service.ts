/**
 * Trip itinerary service.
 * Uses the configured OpenAI-compatible provider when available and an explicitly
 * labeled local destination-based outline as a fallback when it is not.
 */
import OpenAI from "openai";
import { prisma } from "../../lib/prisma";
import { env } from "../../env";
import { createLocalItinerary } from "./local-itinerary";
import type {
  GenerateParams,
  ItineraryData,
  ItineraryDay,
} from "./local-itinerary";

const openai = new OpenAI({
  apiKey: env.OPENAI_API_KEY,
  ...(process.env["OPENAI_BASE_URL"]
    ? { baseURL: process.env["OPENAI_BASE_URL"] }
    : {}),
});
const AI_MODEL = process.env["OPENAI_MODEL"]?.trim() || "gpt-4o-mini";
const TIMEOUT_MS = 20000;

async function buildLocalItinerary(
  params: GenerateParams,
): Promise<ItineraryData> {
  try {
    const destination = await prisma.destination.findFirst({
      where: {
        name: { contains: params.destination, mode: "insensitive" },
        isActive: true,
      },
      select: {
        name: true,
        description: true,
        category: true,
        region: true,
        activities: true,
      },
    });
    return createLocalItinerary(params, destination);
  } catch (error) {
    const errorType = error instanceof Error ? error.name : "UnknownError";
    console.warn(
      `[planner] Destination lookup unavailable (${errorType}); using trip inputs only.`,
    );
    return createLocalItinerary(params);
  }
}

export async function generateItinerary(
  params: GenerateParams,
): Promise<ItineraryData> {
  const { destination, startDate, durationDays, budget, interests } = params;
  const systemPrompt = `You are an Ethiopian travel itinerary planner. Generate valid JSON with schema: { "days": [{ "day": number, "activities": string[], "accommodation": string, "estimatedCost": number, "notes": string }], "totalEstimatedCost": number }. Return exactly ${durationDays} days. Every day needs activities, accommodation and a non-negative estimatedCost. Costs and budget are in USD because that is the API's internal currency. The total may not exceed ${budget}. Be practical, do not invent real business names, and note that opening hours and availability must be verified.`;
  const userPrompt = `Plan a ${durationDays}-day trip to ${destination}, Ethiopia. Start date: ${startDate}. Budget: USD ${budget}. Interests: ${interests.join(", ") || "general sightseeing"}. Return complete JSON only.`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await openai.chat.completions.create(
      {
        model: AI_MODEL,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.7,
        max_tokens: 1800,
        response_format: { type: "json_object" },
      },
      { signal: controller.signal },
    );
    clearTimeout(timer);

    const raw = response.choices[0]?.message?.content ?? "";
    if (!raw.trim()) throw new Error("Empty AI itinerary response.");
    const cleaned = raw.replace(/```(?:json)?\n?/g, "").trim();
    const parsed = JSON.parse(cleaned) as ItineraryData;
    if (!Array.isArray(parsed.days) || parsed.days.length !== durationDays) {
      throw new Error("Generated itinerary has an invalid number of days.");
    }
    if (
      parsed.days.some(
        (day) => !Array.isArray(day.activities) || !day.accommodation,
      )
    ) {
      throw new Error("Generated itinerary is incomplete.");
    }
    const sum = parsed.days.reduce(
      (total, day) => total + Math.max(0, day.estimatedCost || 0),
      0,
    );
    parsed.totalEstimatedCost = Math.min(budget, Math.round(sum * 100) / 100);
    return { ...parsed, generationMode: "AI" };
  } catch (error) {
    clearTimeout(timer);
    const errorType = error instanceof Error ? error.name : "UnknownError";
    console.warn(
      `[planner] AI generation unavailable (${errorType}); returning a local draft.`,
    );
    // Never let provider/quota/network errors block a valid itinerary request.
    return buildLocalItinerary(params);
  }
}

export async function modifyItinerary(
  itineraryId: string,
  dayIndex: number,
  instruction: string,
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

  const systemPrompt = `You are an Ethiopian travel itinerary editor. Return valid JSON with schema: { "days": [{ "day": number, "activities": string[], "accommodation": string, "estimatedCost": number, "notes": string }], "totalEstimatedCost": number }. Keep exactly ${itinerary.durationDays} days and recalculate totalEstimatedCost as the sum of daily costs.`;
  const userPrompt = `Existing itinerary: ${JSON.stringify(itinerary.days)}\nModify day ${dayIndex + 1}: ${instruction}\nReturn the full updated itinerary as JSON.`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await openai.chat.completions.create(
      {
        model: AI_MODEL,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.7,
        max_tokens: 1800,
        response_format: { type: "json_object" },
      },
      { signal: controller.signal },
    );
    const raw = response.choices[0]?.message?.content ?? "";
    if (!raw.trim()) throw new Error("Empty itinerary edit response.");
    const parsed = JSON.parse(raw) as ItineraryData;
    if (
      !Array.isArray(parsed.days) ||
      parsed.days.length !== itinerary.durationDays
    ) {
      throw new Error("Invalid modified itinerary.");
    }
    parsed.totalEstimatedCost =
      Math.round(
        parsed.days.reduce(
          (sum, day) => sum + Math.max(0, day.estimatedCost || 0),
          0,
        ) * 100,
      ) / 100;
    return { ...parsed, generationMode: "AI" };
  } catch {
    const currentDays = Array.isArray(itinerary.days)
      ? (itinerary.days as unknown as ItineraryDay[])
      : [];
    const currentDay = currentDays[dayIndex];
    if (!Array.isArray(currentDays) || !currentDay) {
      throw Object.assign(new Error("That itinerary day was not found."), {
        code: "INVALID_DAY",
        status: 400,
      });
    }

    const instructionText = instruction.trim();
    const replacement = instructionText.match(
      /^(?:replace|swap|change)\s+(.+?)\s+with\s+(.+)$/i,
    );
    const removal = instructionText.match(
      /^(?:remove|delete|skip|drop)(?:\s+(.+))?$/i,
    );
    let activities = [...(currentDay.activities ?? [])];
    if (replacement) {
      const oldItem = replacement[1]!.toLowerCase();
      const newItem = replacement[2]!.trim();
      const matchIndex = activities.findIndex((activity) =>
        activity.toLowerCase().includes(oldItem),
      );
      if (matchIndex >= 0) activities[matchIndex] = newItem;
      else activities.push(newItem);
    } else if (removal) {
      const target = removal[1]?.trim().toLowerCase();
      activities = target
        ? activities.filter(
            (activity) => !activity.toLowerCase().includes(target),
          )
        : activities.slice(0, -1);
      if (!activities.length)
        activities.push(
          "Keep this day flexible and confirm activities locally.",
        );
    } else if (
      /^(?:add|include|visit|try|see|go to)\b/i.test(instructionText)
    ) {
      activities.push(instructionText.replace(/^(?:add|include)\s+/i, ""));
    }

    const updatedDays = currentDays.map((day, index) =>
      index === dayIndex
        ? {
            ...day,
            activities: [...new Set(activities)],
            notes: `${day.notes ? `${day.notes} ` : ""}Local edit applied: ${instructionText}. Verify the details before travel.`,
          }
        : day,
    );
    const totalEstimatedCost =
      Math.round(
        updatedDays.reduce(
          (sum, day) => sum + Math.max(0, day.estimatedCost || 0),
          0,
        ) * 100,
      ) / 100;
    await prisma.itinerary.update({
      where: { id: itineraryId },
      data: {
        days: updatedDays as unknown as import("@prisma/client").Prisma.InputJsonValue,
        totalEstimatedCost,
      },
    });
    return {
      days: updatedDays,
      totalEstimatedCost,
      generationMode: "LOCAL_TEMPLATE",
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function saveItinerary(
  touristId: string,
  data: {
    destination: string;
    startDate: string;
    durationDays: number;
    budget: number;
    days: ItineraryDay[];
    totalEstimatedCost: number;
  },
) {
  return prisma.itinerary.create({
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
}
