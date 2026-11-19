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
  generationMode?: "AI" | "LOCAL_TEMPLATE";
}

export interface GenerateParams {
  destination: string;
  startDate: string;
  durationDays: number;
  budget: number;
  interests: string[];
}

export interface ItineraryDestinationContext {
  name: string;
  description: string;
  category: string;
  region: string;
  activities: string[];
}

/**
 * Build a personalized, conservative itinerary draft without external services.
 * When a matching catalogue entry is supplied, its real activities are used;
 * otherwise the plan is tailored to the traveller's own destination and interests.
 */
export function createLocalItinerary(
  params: GenerateParams,
  destination?: ItineraryDestinationContext | null,
): ItineraryData {
  const placeName = destination?.name?.trim() || params.destination.trim();
  const catalogActivities = (destination?.activities ?? []).filter(
    (activity) => typeof activity === "string" && activity.trim().length > 0,
  );
  const interests = params.interests
    .map((interest) => interest.trim().slice(0, 60))
    .filter(Boolean)
    .slice(0, 12);
  const defaultInterests = [
    destination?.category,
    "local food",
    "easy sightseeing",
  ].filter((item): item is string => Boolean(item?.trim()));
  const daysCount = Math.max(
    1,
    Math.min(30, Math.floor(params.durationDays) || 1),
  );
  const safeBudget = Number.isFinite(params.budget)
    ? Math.max(0, params.budget)
    : 0;
  // Reserve 20% of the submitted cap for unplanned costs; distribute the rest by day.
  const plannedTotal = Math.round(safeBudget * 0.8 * 100) / 100;
  const weights = Array.from({ length: daysCount }, (_, index) => {
    if (daysCount === 1) return 1;
    if (index === 0) return 0.85;
    if (index === daysCount - 1) return 0.75;
    return 1;
  });
  const weightTotal = weights.reduce((sum, weight) => sum + weight, 0);
  let assignedCost = 0;

  const days = Array.from({ length: daysCount }, (_, index) => {
    const dayNumber = index + 1;
    const focus = interests.length
      ? interests[index % interests.length]!
      : (defaultInterests[index % defaultInterests.length] ?? "sightseeing");
    const focusLower = focus.toLowerCase();
    const focusWords = focusLower
      .split(/[^\p{L}\p{N}]+/u)
      .filter((word) => word.length > 2);
    const rankedActivities = catalogActivities
      .map((activity, activityIndex) => ({
        activity,
        activityIndex,
        score: focusWords.reduce(
          (score, word) =>
            score + (activity.toLowerCase().includes(word) ? 2 : 0),
          activity.toLowerCase().includes(focusLower) ? 4 : 0,
        ),
      }))
      .sort((a, b) => b.score - a.score || a.activityIndex - b.activityIndex);
    const catalogActivity = rankedActivities.length
      ? rankedActivities[(dayNumber - 1) % rankedActivities.length]!.activity
      : undefined;

    const focusActivity = /hike|walk|trek|nature|outdoor/i.test(focus)
      ? `Choose a locally verified ${focus} experience near ${placeName}; check conditions and use a qualified guide when needed.`
      : /food|cuisine|coffee|drink/i.test(focus)
        ? `Explore local food and coffee in ${placeName}; ask about ingredients, opening times, and dietary needs.`
        : /history|culture|museum|photo|photography/i.test(focus)
          ? `Plan a ${focus} visit in ${placeName}; confirm access, visitor hours, and photography rules locally.`
          : `Choose a ${focus} experience in ${placeName} and confirm local availability before you go.`;

    const activities: string[] = [];
    if (dayNumber === 1) {
      activities.push(
        `Arrive or get oriented in ${placeName}; confirm local transport and opening times.`,
      );
    }
    activities.push(catalogActivity ?? focusActivity);
    if (dayNumber === daysCount && daysCount > 1) {
      activities.push(
        `Keep time flexible for a final visit, local meal, and onward-travel arrangements in ${placeName}.`,
      );
    } else if (daysCount > 1 && dayNumber > 1 && dayNumber < daysCount) {
      activities.push(
        `Leave a relaxed window to explore the surrounding area of ${placeName} at your own pace.`,
      );
    }

    const date = new Date(`${params.startDate}T12:00:00`);
    if (!Number.isNaN(date.getTime())) date.setDate(date.getDate() + index);
    const dateLabel = Number.isNaN(date.getTime())
      ? `day ${dayNumber}`
      : new Intl.DateTimeFormat("en", {
          weekday: "long",
          month: "short",
          day: "numeric",
        }).format(date);

    const dayCost =
      index === daysCount - 1
        ? Math.round((plannedTotal - assignedCost) * 100) / 100
        : Math.round(((plannedTotal * weights[index]!) / weightTotal) * 100) /
          100;
    assignedCost += dayCost;

    return {
      day: dayNumber,
      activities: [...new Set(activities)],
      accommodation: `Compare well-reviewed, locally registered stays in or near ${placeName} that fit your budget.`,
      estimatedCost: dayCost,
      notes: `Flexible ${focus.toLowerCase()}-focused outline for ${dateLabel}${destination?.region ? ` in ${destination.region}` : ""}. Confirm current access, prices, transport, and local guidance before travel.`,
    };
  });

  return {
    days,
    totalEstimatedCost: plannedTotal,
    generationMode: "LOCAL_TEMPLATE",
  };
}
