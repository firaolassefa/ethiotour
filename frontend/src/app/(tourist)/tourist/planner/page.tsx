"use client";

import { useState } from "react";
import api from "@/lib/api";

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
}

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
    setLoading(true);
    setSavedId(null);
    try {
      const res = await api.post("/ai/itinerary", {
        destination: form.destination,
        startDate: form.startDate,
        durationDays: parseInt(form.durationDays),
        budget: parseFloat(form.budget),
        interests: form.interests ? form.interests.split(",").map((s) => s.trim()) : [],
      });
      setItinerary(res.data.data as Itinerary);
    } catch {
      setError("Could not generate itinerary. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleModify(dayIndex: number) {
    if (!modifyInstruction.trim()) return;
    setLoading(true);
    try {
      const res = await api.patch(`/ai/itinerary/${savedId ?? "temp"}`, {
        dayIndex,
        instruction: modifyInstruction,
      });
      setItinerary(res.data.data as Itinerary);
      setModifyDay(null);
      setModifyInstruction("");
    } catch {
      setError("Could not modify itinerary.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSave() {
    if (!itinerary) return;
    setSaving(true);
    try {
      const res = await api.post("/ai/itinerary/temp/save", {
        destination: form.destination,
        startDate: form.startDate,
        durationDays: parseInt(form.durationDays),
        budget: parseFloat(form.budget),
        days: itinerary.days,
        totalEstimatedCost: itinerary.totalEstimatedCost,
      });
      setSavedId((res.data.data as { id: string }).id);
      alert("Itinerary saved to your profile!");
    } catch {
      setError("Could not save itinerary.");
    } finally {
      setSaving(false);
    }
  }

  async function handleExport() {
    if (!savedId) { alert("Please save the itinerary first."); return; }
    setExporting(true);
    try {
      const res = await api.get(`/ai/itinerary/${savedId}/export`, { responseType: "blob" });
      const url = URL.createObjectURL(new Blob([res.data as BlobPart], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `itinerary-${savedId}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setError("Could not export PDF.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl p-6">
      <h1 className="mb-2 text-2xl font-bold text-gray-900">📅 AI Trip Planner</h1>
      <p className="mb-6 text-gray-500">Generate a personalized day-by-day itinerary for Ethiopia.</p>

      {/* Form */}
      <form onSubmit={handleGenerate} className="mb-8 grid gap-4 rounded-xl bg-white p-6 shadow-sm sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Destination</label>
          <input
            required value={form.destination}
            onChange={(e) => setForm((f) => ({ ...f, destination: e.target.value }))}
            placeholder="e.g. Lalibela"
            className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-primary-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Start Date</label>
          <input
            type="date" required value={form.startDate}
            onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
            className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-primary-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Duration (days)</label>
          <input
            type="number" min="1" max="30" required value={form.durationDays}
            onChange={(e) => setForm((f) => ({ ...f, durationDays: e.target.value }))}
            className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-primary-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Budget (USD)</label>
          <input
            type="number" min="1" required value={form.budget}
            onChange={(e) => setForm((f) => ({ ...f, budget: e.target.value }))}
            placeholder="500"
            className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-primary-500 focus:outline-none"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1 block text-sm font-medium text-gray-700">Interests (comma-separated)</label>
          <input
            value={form.interests}
            onChange={(e) => setForm((f) => ({ ...f, interests: e.target.value }))}
            placeholder="history, hiking, cultural sites, food"
            className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-primary-500 focus:outline-none"
          />
        </div>
        {error && <p className="sm:col-span-2 rounded bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}
        <button
          type="submit" disabled={loading}
          className="sm:col-span-2 rounded-lg bg-primary-500 py-2.5 font-semibold text-white hover:bg-primary-600 disabled:opacity-60"
        >
          {loading ? "Generating…" : "✨ Generate Itinerary"}
        </button>
      </form>

      {/* Result */}
      {itinerary && (
        <div className="rounded-xl bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold text-gray-800">Your Itinerary</h2>
            <div className="flex gap-2">
              <button
                onClick={handleSave} disabled={saving}
                className="rounded-lg bg-secondary-500 px-4 py-1.5 text-sm font-medium text-white hover:bg-secondary-600 disabled:opacity-60"
              >
                {saving ? "Saving…" : "💾 Save"}
              </button>
              <button
                onClick={handleExport} disabled={exporting || !savedId}
                className="rounded-lg border border-gray-300 px-4 py-1.5 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-60"
              >
                {exporting ? "Exporting…" : "📄 PDF"}
              </button>
            </div>
          </div>

          <div className="mb-4 flex items-center gap-4 rounded-lg bg-primary-50 px-4 py-3">
            <span className="text-sm text-gray-600">Total estimated cost:</span>
            <span className="font-bold text-primary-700">${itinerary.totalEstimatedCost.toFixed(2)}</span>
          </div>

          <div className="space-y-4">
            {itinerary.days.map((day) => (
              <div key={day.day} className="rounded-lg border border-gray-100 p-4">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="font-semibold text-gray-800">Day {day.day}</h3>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-gray-500">${day.estimatedCost.toFixed(2)}</span>
                    <button
                      onClick={() => setModifyDay(modifyDay === day.day ? null : day.day)}
                      className="rounded border border-gray-200 px-2 py-0.5 text-xs text-gray-500 hover:bg-gray-50"
                    >
                      ✏️ Modify
                    </button>
                  </div>
                </div>
                <div className="mb-1 flex flex-wrap gap-1">
                  {day.activities.map((a, i) => (
                    <span key={i} className="rounded-full bg-secondary-100 px-2 py-0.5 text-xs text-secondary-700">
                      {a}
                    </span>
                  ))}
                </div>
                <p className="text-sm text-gray-500">🏨 {day.accommodation}</p>
                {day.notes && <p className="mt-1 text-xs italic text-gray-400">{day.notes}</p>}

                {modifyDay === day.day && (
                  <div className="mt-3 flex gap-2">
                    <input
                      value={modifyInstruction}
                      onChange={(e) => setModifyInstruction(e.target.value)}
                      placeholder="e.g. Replace hiking with a museum visit"
                      className="flex-1 rounded border border-gray-300 px-3 py-1.5 text-sm focus:border-primary-500 focus:outline-none"
                    />
                    <button
                      onClick={() => handleModify(day.day - 1)}
                      className="rounded bg-primary-500 px-3 py-1.5 text-sm text-white hover:bg-primary-600"
                    >
                      Apply
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
