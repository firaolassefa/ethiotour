"use client";

import { useState } from "react";
import api from "@/lib/api";

type Direction = "en-am" | "am-en";

interface TranslationResult { translation: string; category: string; }
interface TranslationError { error: "PHRASE_NOT_AVAILABLE"; suggestions: string[]; }
type Result = TranslationResult | TranslationError;

const SAMPLE_PHRASES = [
  "Hello", "Thank you", "Where is the hotel?",
  "How much does this cost?", "I need help", "Please call a doctor",
  "I want to visit Lalibela", "What time does the tour start?",
];

export default function LanguagePage() {
  const [phrase, setPhrase] = useState("");
  const [direction, setDirection] = useState<Direction>("en-am");
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleTranslate(e: React.FormEvent) {
    e.preventDefault();
    if (!phrase.trim()) return;
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const res = await api.post("/language/translate", { phrase: phrase.trim(), direction });
      setResult(res.data.data as Result);
    } catch {
      setError("Translation service unavailable. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl p-6">
      <h1 className="mb-2 text-2xl font-bold text-gray-900">🌐 Amharic ↔ English Translator</h1>
      <p className="mb-6 text-gray-500">Translate any phrase for your Ethiopia trip — greetings, questions, emergencies, and more.</p>

      <form onSubmit={handleTranslate} className="mb-6 rounded-xl bg-white p-6 shadow-sm">
        {/* Direction toggle */}
        <div className="mb-4 flex overflow-hidden rounded-lg border border-gray-200">
          {(["en-am", "am-en"] as Direction[]).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDirection(d)}
              className={`flex-1 py-2 text-sm font-medium transition ${
                direction === d ? "bg-primary-500 text-white" : "text-gray-600 hover:bg-gray-50"
              }`}
            >
              {d === "en-am" ? "English → Amharic" : "Amharic → English"}
            </button>
          ))}
        </div>

        <textarea
          rows={3}
          value={phrase}
          onChange={(e) => setPhrase(e.target.value)}
          placeholder={direction === "en-am" ? "Enter English phrase…" : "የአማርኛ ሐረግ ያስገቡ…"}
          className="mb-4 w-full rounded-lg border border-gray-300 px-4 py-3 focus:border-primary-500 focus:outline-none"
        />

        {error && <p className="mb-3 rounded bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={loading || !phrase.trim()}
          className="w-full rounded-lg bg-primary-500 py-2.5 font-semibold text-white hover:bg-primary-600 disabled:opacity-60"
        >
          {loading ? "Translating…" : "Translate"}
        </button>
      </form>

      {/* Result */}
      {result && (
        <div className="mb-6 rounded-xl bg-white p-6 shadow-sm">
          {"error" in result ? (
            <div>
              <p className="mb-2 text-sm font-medium text-orange-600">
                Couldn't translate that phrase. Try rephrasing it.
              </p>
              {result.suggestions.length > 0 && (
                <>
                  <p className="mb-2 text-sm text-gray-500">Try one of these instead:</p>
                  <ul className="space-y-1">
                    {result.suggestions.map((s, i) => (
                      <li key={i}>
                        <button
                          onClick={() => setPhrase(s)}
                          className="text-sm text-primary-600 hover:underline"
                        >
                          {s}
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          ) : (
            <div>
              <span className="mb-1 block rounded-full bg-secondary-100 px-3 py-0.5 text-xs text-secondary-700 w-fit">
                {result.category}
              </span>
              <p className="mt-3 text-2xl font-semibold text-gray-800">{result.translation}</p>
            </div>
          )}
        </div>
      )}

      {/* Sample phrases */}
      <div className="rounded-xl bg-white p-5 shadow-sm">
        <h2 className="mb-3 font-semibold text-gray-700">Quick phrases</h2>
        <div className="flex flex-wrap gap-2">
          {SAMPLE_PHRASES.map((p) => (
            <button
              key={p}
              onClick={() => { setPhrase(p); setDirection("en-am"); }}
              className="rounded-full border border-gray-200 px-3 py-1 text-sm text-gray-600 hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700"
            >
              {p}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
