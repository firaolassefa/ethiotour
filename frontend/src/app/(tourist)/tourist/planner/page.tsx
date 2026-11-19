"use client";

import { useState } from "react";
import api from "@/lib/api";
import { etbToUsd, formatEtb as formatPriceEtb, USD_TO_ETB } from "@/lib/price";

interface ItineraryDay {
  day: number;
  activities: string[];
  accommodation: string;
  estimatedCost: number;
  notes: string;
}

interface Itinerary {
  days: ItineraryDay[];
  totalEstimatedCost: number;
  generationMode?: "AI" | "LOCAL_TEMPLATE";
}

// API and persistence expect USD; traveler-entered budgets are ETB.
const ETB_PER_USD = USD_TO_ETB;

function safeBackendError(error: unknown): {
  message: string;
  code: string;
  status?: number;
} {
  if (!error || typeof error !== "object") return { message: "", code: "" };
  const response = (error as { response?: { status?: number; data?: unknown } })
    .response;
  const payload =
    response?.data && typeof response.data === "object"
      ? (response.data as { error?: unknown; message?: unknown })
      : {};
  const nested =
    payload.error && typeof payload.error === "object"
      ? (payload.error as { message?: unknown; code?: unknown })
      : {};
  const candidate =
    typeof nested.message === "string" ? nested.message : payload.message;
  const message = typeof candidate === "string" ? candidate.trim() : "";
  const safeMessage =
    message.length <= 240 &&
    !/\b(?:sk-[A-Za-z0-9_-]{12,}|Bearer\s+\S+|password\s*[:=]|authorization\s*[:=])|\bat\s+\S+\s*\(/i.test(
      message,
    )
      ? message
      : "";
  return {
    message: safeMessage,
    code: typeof nested.code === "string" ? nested.code : "",
    ...(typeof response?.status === "number"
      ? { status: response.status }
      : {}),
  };
}

function providerUnavailableMessage(detail = "") {
  const action =
    "AI itinerary generation and editing are currently unavailable. Check the configured AI provider's credits and settings, then try again; your trip details are still in this form.";
  return detail ? `${action} Details: ${detail}` : action;
}

function actionErrorMessage(
  error: unknown,
  fallback: string,
  providerAction = false,
): string {
  const { message, code, status } = safeBackendError(error);
  if (
    code === "AI_PROVIDER_UNAVAILABLE" ||
    (providerAction && status === 503) ||
    /credit|quota|billing|provider.{0,24}unavailable/i.test(message)
  ) {
    return providerUnavailableMessage(message);
  }
  return message || fallback;
}

function formatEtb(usd: number): string {
  return formatPriceEtb(usd);
}

function createBrowserDraft(
  destination: string,
  startDate: string,
  durationDays: number,
  budgetEtb: number,
  rawInterests: string,
): Itinerary {
  const place = destination.trim();
  const interests = rawInterests
    .split(",")
    .map((interest) => interest.trim().slice(0, 60))
    .filter(Boolean)
    .slice(0, 12);
  const plannedTotal = Math.round(etbToUsd(budgetEtb) * 0.8 * 100) / 100;
  const weights = Array.from({ length: durationDays }, (_, index) => {
    if (durationDays === 1) return 1;
    if (index === 0) return 0.85;
    if (index === durationDays - 1) return 0.75;
    return 1;
  });
  const weightTotal = weights.reduce((sum, weight) => sum + weight, 0);
  let assigned = 0;

  const days = Array.from({ length: durationDays }, (_, index) => {
    const dayNumber = index + 1;
    const focus = interests.length
      ? interests[index % interests.length]!
      : ["local highlights", "food and coffee", "relaxed sightseeing"][
          index % 3
        ]!;
    const focusActivity = /hike|walk|trek|nature|outdoor/i.test(focus)
      ? `Choose a locally verified ${focus} experience near ${place}; check conditions and use a qualified guide when needed.`
      : /food|cuisine|coffee|drink/i.test(focus)
        ? `Explore local food and coffee in ${place}; ask about ingredients, opening times, and dietary needs.`
        : /history|culture|museum|photo|photography/i.test(focus)
          ? `Plan a ${focus} visit in ${place}; confirm access, visitor hours, and photography rules locally.`
          : `Choose a ${focus} experience in ${place} and confirm local availability before you go.`;
    const activities: string[] = [];
    if (dayNumber === 1) {
      activities.push(
        `Arrive or get oriented in ${place}; confirm local transport and opening times.`,
      );
    }
    activities.push(focusActivity);
    if (dayNumber === durationDays && durationDays > 1) {
      activities.push(
        `Keep time flexible for a final visit, local meal, and onward-travel arrangements in ${place}.`,
      );
    } else if (dayNumber > 1 && dayNumber < durationDays) {
      activities.push(
        `Leave a relaxed window to explore the surrounding area of ${place} at your own pace.`,
      );
    }

    const date = new Date(`${startDate}T12:00:00`);
    if (!Number.isNaN(date.getTime())) date.setDate(date.getDate() + index);
    const dateLabel = Number.isNaN(date.getTime())
      ? `day ${dayNumber}`
      : new Intl.DateTimeFormat("en", {
          weekday: "long",
          month: "short",
          day: "numeric",
        }).format(date);
    const estimatedCost =
      index === durationDays - 1
        ? Math.round((plannedTotal - assigned) * 100) / 100
        : Math.round(((plannedTotal * weights[index]!) / weightTotal) * 100) /
          100;
    assigned += estimatedCost;

    return {
      day: dayNumber,
      activities,
      accommodation: `Compare well-reviewed, locally registered stays in or near ${place} that fit your budget.`,
      estimatedCost,
      notes: `Flexible ${focus.toLowerCase()}-focused outline for ${dateLabel}. Confirm current access, prices, transport, and local guidance before travel.`,
    };
  });

  return {
    days,
    totalEstimatedCost: plannedTotal,
    generationMode: "LOCAL_TEMPLATE",
  };
}

const suggestedInterests = [
  "History",
  "Hiking",
  "Culture",
  "Food",
  "Nature",
  "Photography",
];

export default function PlannerPage() {
  const [form, setForm] = useState({
    destination: "",
    startDate: "",
    durationDays: "3",
    budget: "",
    interests: "",
  });
  const [itinerary, setItinerary] = useState<Itinerary | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [modifyDay, setModifyDay] = useState<number | null>(null);
  const [modifyInstruction, setModifyInstruction] = useState("");

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const durationDays = Number(form.durationDays);
    const budgetEtb = Number(form.budget);
    if (
      !form.destination.trim() ||
      !form.startDate ||
      !Number.isFinite(Date.parse(form.startDate)) ||
      !Number.isInteger(durationDays) ||
      durationDays < 1 ||
      durationDays > 30 ||
      !Number.isFinite(budgetEtb) ||
      budgetEtb < ETB_PER_USD
    ) {
      setError(
        `Check the trip details: enter a destination and start date, a whole-number duration from 1–30 days, and a budget of at least ${ETB_PER_USD} ETB.`,
      );
      return;
    }
    setLoading(true);
    setSavedId(null);
    setItinerary(null);
    try {
      const res = await api.post("/ai/itinerary", {
        destination: form.destination.trim(),
        startDate: form.startDate,
        durationDays,
        budget: etbToUsd(budgetEtb),
        interests: form.interests
          ? form.interests.split(",").map((s) => s.trim())
          : [],
      });
      const generated = res.data.data as Itinerary;
      if (
        !generated ||
        !Array.isArray(generated.days) ||
        generated.days.length !== durationDays
      ) {
        throw new Error("The planner returned an incomplete itinerary.");
      }
      setItinerary(generated);
    } catch (error) {
      const { status } = safeBackendError(error);
      if (status === undefined || status >= 500) {
        setItinerary(
          createBrowserDraft(
            form.destination,
            form.startDate,
            durationDays,
            budgetEtb,
            form.interests,
          ),
        );
        setError("");
      } else {
        setError(
          actionErrorMessage(
            error,
            "Could not generate the itinerary. Please try again.",
            true,
          ),
        );
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleModify(dayIndex: number) {
    if (!modifyInstruction.trim()) {
      setError(
        "Enter an instruction describing how you want to change this day.",
      );
      return;
    }
    setError("");
    setLoading(true);
    try {
      let itineraryId = savedId;
      if (!itineraryId && itinerary) {
        const saveResponse = await api.post("/ai/itinerary/temp/save", {
          destination: form.destination,
          startDate: form.startDate,
          durationDays: parseInt(form.durationDays),
          budget: etbToUsd(Number(form.budget)),
          days: itinerary.days,
          totalEstimatedCost: itinerary.totalEstimatedCost,
        });
        itineraryId = (saveResponse.data.data as { id: string }).id;
        setSavedId(itineraryId);
      }
      if (!itineraryId)
        throw new Error("Save the itinerary before editing a day.");
      const res = await api.patch(`/ai/itinerary/${itineraryId}`, {
        dayIndex,
        instruction: modifyInstruction,
      });
      setItinerary(res.data.data as Itinerary);
      setModifyDay(null);
      setModifyInstruction("");
    } catch (error) {
      setError(
        actionErrorMessage(error, "Could not modify the itinerary.", true),
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleSave() {
    if (!itinerary) return;
    setError("");
    setSaving(true);
    try {
      const res = await api.post("/ai/itinerary/temp/save", {
        destination: form.destination,
        startDate: form.startDate,
        durationDays: parseInt(form.durationDays),
        budget: etbToUsd(Number(form.budget)),
        days: itinerary.days,
        totalEstimatedCost: itinerary.totalEstimatedCost,
      });
      setSavedId((res.data.data as { id: string }).id);
      alert("Itinerary saved to your profile!");
    } catch (error) {
      setError(actionErrorMessage(error, "Could not save the itinerary."));
    } finally {
      setSaving(false);
    }
  }

  async function handleExport() {
    if (!savedId) {
      alert("Please save the itinerary first.");
      return;
    }
    setError("");
    setExporting(true);
    try {
      const res = await api.get(`/ai/itinerary/${savedId}/export`, {
        responseType: "blob",
      });
      const url = URL.createObjectURL(
        new Blob([res.data as BlobPart], { type: "application/pdf" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = `itinerary-${savedId}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setError(actionErrorMessage(error, "Could not export the PDF."));
    } finally {
      setExporting(false);
    }
  }

  function toggleInterest(interest: string) {
    const currentInterests = form.interests
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    const selected = currentInterests.some(
      (item) => item.toLowerCase() === interest.toLowerCase(),
    );
    const updatedInterests = selected
      ? currentInterests.filter(
          (item) => item.toLowerCase() !== interest.toLowerCase(),
        )
      : [...currentInterests, interest.toLowerCase()];
    setForm((current) => ({
      ...current,
      interests: updatedInterests.join(", "),
    }));
  }

  const selectedInterests = form.interests
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

  return (
    <main className="tt-page tt-page--narrow">
      <header className="tt-page-head">
        <div className="tt-page-head__copy">
          <p className="tt-kicker">Your journey, thoughtfully planned</p>
          <h1 className="tt-title">AI trip planner</h1>
          <p className="tt-lead">
            Shape a day-by-day Ethiopia itinerary around your dates, pace, and
            budget. Start with the details that matter to you; you can refine
            each day once your plan is ready.
          </p>
        </div>
        <span className="tt-badge">✦ Made for Ethiopia</span>
      </header>

      <form
        onSubmit={handleGenerate}
        className="tt-card tt-card__body tt-stack"
        aria-busy={loading}
      >
        <div className="tt-row tt-row--between">
          <div>
            <p className="tt-kicker">01 / The essentials</p>
            <h2 className="tt-card__title">Where would you like to go?</h2>
          </div>
          <span className="tt-muted" aria-hidden="true">
            ✧
          </span>
        </div>

        <div className="tt-grid tt-grid--2">
          <div>
            <label className="tt-label" htmlFor="planner-destination">
              Destination
            </label>
            <input
              id="planner-destination"
              required
              value={form.destination}
              onChange={(e) =>
                setForm((f) => ({ ...f, destination: e.target.value }))
              }
              placeholder="e.g. Lalibela"
              className="tt-field"
              autoComplete="off"
            />
          </div>
          <div>
            <label className="tt-label" htmlFor="planner-start-date">
              Start date
            </label>
            <input
              id="planner-start-date"
              type="date"
              required
              value={form.startDate}
              onChange={(e) =>
                setForm((f) => ({ ...f, startDate: e.target.value }))
              }
              className="tt-field"
            />
          </div>
          <div>
            <label className="tt-label" htmlFor="planner-duration">
              Duration <span className="tt-muted">· days</span>
            </label>
            <input
              id="planner-duration"
              type="number"
              min="1"
              max="30"
              step="1"
              required
              value={form.durationDays}
              onChange={(e) =>
                setForm((f) => ({ ...f, durationDays: e.target.value }))
              }
              className="tt-field"
              aria-describedby="planner-duration-help"
            />
            <p id="planner-duration-help" className="tt-card__copy">
              Choose a whole number from 1 to 30 days.
            </p>
          </div>
          <div>
            <label className="tt-label" htmlFor="planner-budget">
              Your budget <span className="tt-muted">· ETB</span>
            </label>
            <input
              id="planner-budget"
              type="number"
              min={ETB_PER_USD}
              step="any"
              required
              value={form.budget}
              onChange={(e) =>
                setForm((f) => ({ ...f, budget: e.target.value }))
              }
              placeholder="e.g. 15,500"
              className="tt-field"
              aria-describedby="planner-budget-help"
            />
            <p id="planner-budget-help" className="tt-card__copy">
              Minimum {ETB_PER_USD} ETB. Planning conversion: 1 USD ={" "}
              {ETB_PER_USD} ETB; the planner API receives USD.
            </p>
          </div>
        </div>

        <hr className="tt-divider" />
        <div>
          <label className="tt-label" htmlFor="planner-interests">
            What are you interested in?
          </label>
          <input
            id="planner-interests"
            value={form.interests}
            onChange={(e) =>
              setForm((f) => ({ ...f, interests: e.target.value }))
            }
            placeholder="Add your interests, separated by commas"
            className="tt-field"
            aria-describedby="planner-interest-help"
          />
          <p id="planner-interest-help" className="tt-card__copy">
            Choose a few ideas or write your own.
          </p>
          <div
            className="tt-row"
            style={{ flexWrap: "wrap", marginTop: 11 }}
            aria-label="Suggested interests"
          >
            {suggestedInterests.map((interest) => {
              const isSelected = selectedInterests.includes(
                interest.toLowerCase(),
              );
              return (
                <button
                  key={interest}
                  type="button"
                  className={`tt-chip${isSelected ? " is-active" : ""}`}
                  aria-pressed={isSelected}
                  onClick={() => toggleInterest(interest)}
                >
                  {isSelected ? "✓ " : "+ "}
                  {interest}
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <p className="tt-alert" role="alert">
            {error}
          </p>
        )}
        <div
          className="tt-row tt-row--between"
          style={{ flexWrap: "wrap", paddingTop: 2 }}
        >
          <p className="tt-card__copy" style={{ margin: 0 }}>
            Your plan is a starting point—you can tailor each day.
          </p>
          <button
            type="submit"
            disabled={loading}
            className="tt-button tt-button--primary"
          >
            {loading ? "Planning your trip…" : "✦ Generate my itinerary"}
          </button>
        </div>
      </form>

      {loading && (
        <div
          className="tt-card tt-card__body tt-row"
          role="status"
          aria-live="polite"
          style={{ marginTop: 22 }}
        >
          <span aria-hidden="true">✦</span>
          <p className="tt-card__copy" style={{ margin: 0 }}>
            Finding a thoughtful rhythm for your days…
          </p>
        </div>
      )}

      {itinerary ? (
        <section
          className="tt-card tt-card__body tt-stack tt-motion-item"
          aria-labelledby="itinerary-heading"
          style={{ marginTop: 22 }}
        >
          <div
            className="tt-row tt-row--between"
            style={{ flexWrap: "wrap", alignItems: "flex-start" }}
          >
            <div>
              <p className="tt-kicker">Your trip at a glance</p>
              <h2 id="itinerary-heading" className="tt-card__title">
                Your itinerary
              </h2>
              <p className="tt-card__copy">
                {form.destination}
                {form.startDate ? ` · ${form.startDate}` : ""} ·{" "}
                {form.durationDays} days
              </p>
            </div>
            <div className="tt-row" style={{ flexWrap: "wrap" }}>
              {savedId && (
                <span className="tt-badge" role="status">
                  Saved to your trips
                </span>
              )}
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="tt-button tt-button--quiet"
              >
                {saving ? "Saving…" : "Save trip"}
              </button>
              <button
                type="button"
                onClick={handleExport}
                disabled={exporting || !savedId}
                className="tt-button tt-button--outline"
              >
                {exporting ? "Exporting…" : "Export PDF"}
              </button>
            </div>
          </div>

          <div
            className="tt-card"
            style={{ padding: "16px 18px", background: "var(--accent-soft)" }}
          >
            <p className="tt-kicker" style={{ marginBottom: 5 }}>
              Estimated total
            </p>
            <p
              style={{
                margin: 0,
                color: "var(--accent-strong)",
                fontSize: 26,
                fontWeight: 750,
              }}
            >
              {formatEtb(itinerary.totalEstimatedCost)}
            </p>
          </div>

          <div className="tt-stack">
            {itinerary.days.map((day) => (
              <article
                key={day.day}
                className="tt-card tt-motion-item"
                style={{ padding: 18 }}
              >
                <div
                  className="tt-row tt-row--between"
                  style={{ flexWrap: "wrap", alignItems: "flex-start" }}
                >
                  <div>
                    <p className="tt-kicker" style={{ marginBottom: 5 }}>
                      Day {day.day}
                    </p>
                    <h3 className="tt-card__title" style={{ fontSize: 19 }}>
                      A day to discover
                    </h3>
                  </div>
                  <div className="tt-row">
                    <span className="tt-badge">
                      {formatEtb(day.estimatedCost)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setModifyDay(modifyDay === day.day ? null : day.day)
                      }
                      aria-expanded={modifyDay === day.day}
                      aria-controls={`modify-day-${day.day}`}
                      className="tt-button tt-button--outline"
                    >
                      {modifyDay === day.day ? "Close edit" : "Modify day"}
                    </button>
                  </div>
                </div>

                {day.activities.length > 0 && (
                  <div
                    className="tt-row"
                    style={{ flexWrap: "wrap", marginTop: 15 }}
                    aria-label={`Day ${day.day} activities`}
                  >
                    {day.activities.map((activity, index) => (
                      <span
                        key={`${day.day}-${index}`}
                        className="tt-chip"
                        style={{ cursor: "default" }}
                      >
                        {activity}
                      </span>
                    ))}
                  </div>
                )}
                <div
                  className="tt-card"
                  style={{
                    marginTop: 14,
                    padding: "12px 14px",
                    background: "var(--surface-soft)",
                  }}
                >
                  <p className="tt-label" style={{ marginBottom: 4 }}>
                    Stay
                  </p>
                  <p className="tt-card__copy" style={{ margin: 0 }}>
                    {day.accommodation}
                  </p>
                </div>
                {day.notes && (
                  <p className="tt-card__copy" style={{ marginTop: 12 }}>
                    {day.notes}
                  </p>
                )}

                {modifyDay === day.day && (
                  <div
                    id={`modify-day-${day.day}`}
                    className="tt-row"
                    style={{
                      alignItems: "flex-end",
                      flexWrap: "wrap",
                      marginTop: 16,
                    }}
                  >
                    <div style={{ flex: "1 1 240px" }}>
                      <label
                        className="tt-label"
                        htmlFor={`modify-instruction-${day.day}`}
                      >
                        How should this day change?
                      </label>
                      <input
                        id={`modify-instruction-${day.day}`}
                        value={modifyInstruction}
                        onChange={(e) => setModifyInstruction(e.target.value)}
                        placeholder="e.g. Replace hiking with a museum visit"
                        className="tt-field"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleModify(day.day - 1)}
                      className="tt-button tt-button--primary"
                    >
                      Apply change
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      ) : !loading ? (
        <section
          className="tt-empty"
          aria-labelledby="planner-empty-heading"
          style={{ marginTop: 22 }}
        >
          <div className="tt-empty__icon" aria-hidden="true">
            ✦
          </div>
          <h2 id="planner-empty-heading">Your next story starts here</h2>
          <p>
            Share a destination and a few trip details to create a personal
            day-by-day plan.
          </p>
        </section>
      ) : null}
    </main>
  );
}
