"use client";

import { useState } from "react";
import api from "@/lib/api";

type Direction = "en-am" | "am-en";
type Language = "en" | "am";

interface TranslationResult {
  translation: string;
  category: string;
}

interface TranslationError {
  error: "PHRASE_NOT_AVAILABLE";
  suggestions: string[];
}

type Result = TranslationResult | TranslationError;

const SAMPLE_PHRASES = [
  "Hello",
  "Thank you",
  "Where is the hotel?",
  "How much does this cost?",
  "I need help",
  "Please call a doctor",
  "I want to visit Lalibela",
  "What time does the tour start?",
];

function directionForSource(language: Language): Direction {
  return language === "en" ? "en-am" : "am-en";
}

export default function LanguagePage() {
  const [phrase, setPhrase] = useState("");
  const [direction, setDirection] = useState<Direction>("en-am");
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [actionMessage, setActionMessage] = useState("");

  const sourceLanguage: Language = direction === "en-am" ? "en" : "am";
  const targetLanguage: Language = sourceLanguage === "en" ? "am" : "en";

  async function handleTranslate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!phrase.trim()) return;

    setLoading(true);
    setError("");
    setResult(null);
    setActionMessage("");

    try {
      const res = await api.post("/language/translate", {
        phrase: phrase.trim(),
        direction,
      });
      setResult(res.data.data as Result);
    } catch (err: unknown) {
      const responseMessage = (
        err as { response?: { data?: { error?: { message?: string } } } }
      )?.response?.data?.error?.message;
      setError(
        responseMessage ??
          "The translation service is unavailable right now. Your text is still here—please try again shortly.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleCopy() {
    if (!result || "error" in result) return;
    try {
      await navigator.clipboard.writeText(result.translation);
      setActionMessage("Translation copied to clipboard.");
    } catch {
      setActionMessage("Clipboard access is unavailable in this browser.");
    }
  }

  function handleListen() {
    if (!result || "error" in result) return;
    if (
      !("speechSynthesis" in window) ||
      !("SpeechSynthesisUtterance" in window)
    ) {
      setActionMessage("Speech playback is unavailable in this browser.");
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(result.translation);
    utterance.lang = targetLanguage === "am" ? "am-ET" : "en-US";
    window.speechSynthesis.speak(utterance);
    setActionMessage("Playing the translation aloud.");
  }

  function handleTargetLanguageChange(language: Language) {
    setDirection(directionForSource(language === "en" ? "am" : "en"));
  }

  return (
    <main className="tt-page tt-page--narrow">
      <header className="tt-page-head">
        <div className="tt-page-head__copy">
          <p className="tt-kicker">Your words, understood</p>
          <h1 className="tt-title">English ↔ Amharic</h1>
          <p className="tt-lead">
            Find the right words for your Ethiopia trip, from everyday greetings
            to getting help on the go.
          </p>
        </div>
        <span
          className="tt-badge"
          aria-label="Translation directions: English and Amharic"
        >
          አማርኛ · ENGLISH
        </span>
      </header>

      <form
        onSubmit={handleTranslate}
        className="tt-card tt-card__body tt-stack"
      >
        <div className="tt-grid tt-grid--2" aria-label="Translation languages">
          <label>
            <span className="tt-label">Translate from</span>
            <select
              className="tt-select"
              value={sourceLanguage}
              onChange={(event) =>
                setDirection(directionForSource(event.target.value as Language))
              }
              aria-label="Translate from language"
            >
              <option value="en">English</option>
              <option value="am">Amharic · አማርኛ</option>
            </select>
          </label>
          <label>
            <span className="tt-label">Translate to</span>
            <select
              className="tt-select"
              value={targetLanguage}
              onChange={(event) =>
                handleTargetLanguageChange(event.target.value as Language)
              }
              aria-label="Translate to language"
            >
              <option value="am">Amharic · አማርኛ</option>
              <option value="en">English</option>
            </select>
          </label>
        </div>

        <div className="tt-grid tt-grid--2">
          <div className="tt-stack">
            <div className="tt-row tt-row--between">
              <label className="tt-label" htmlFor="translation-source">
                Your phrase
              </label>
              <span className="tt-muted" aria-hidden="true">
                {sourceLanguage === "am" ? "አማርኛ" : "EN"}
              </span>
            </div>
            <textarea
              id="translation-source"
              rows={5}
              value={phrase}
              onChange={(event) => setPhrase(event.target.value)}
              placeholder={
                sourceLanguage === "en"
                  ? "Type a phrase to translate…"
                  : "የአማርኛ ሐረግ ያስገቡ…"
              }
              className="tt-textarea"
              aria-describedby={error ? "translation-error" : undefined}
            />

            {error && (
              <p id="translation-error" className="tt-alert" role="alert">
                {error}
              </p>
            )}
          </div>

          <section
            className="tt-stack"
            aria-labelledby="translation-result-heading"
            aria-live="polite"
          >
            <div className="tt-row tt-row--between">
              <h2
                id="translation-result-heading"
                className="tt-label"
                style={{ marginBottom: 0 }}
              >
                Translation
              </h2>
              {result && !("error" in result) && (
                <div className="tt-row">
                  <button
                    type="button"
                    className="tt-button tt-button--outline"
                    onClick={handleCopy}
                  >
                    Copy
                  </button>
                  <button
                    type="button"
                    className="tt-button tt-button--outline"
                    onClick={handleListen}
                  >
                    Listen
                  </button>
                </div>
              )}
            </div>

            {result ? (
              "error" in result ? (
                <div className="tt-alert">
                  <p style={{ margin: 0, fontWeight: 700 }}>
                    No offline phrasebook match found.
                  </p>
                  {result.suggestions.length > 0 && (
                    <div className="tt-stack" style={{ marginTop: 10 }}>
                      <span>Try one of these instead:</span>
                      <div className="tt-row" style={{ flexWrap: "wrap" }}>
                        {result.suggestions.map((suggestion) => (
                          <button
                            key={suggestion}
                            type="button"
                            className="tt-chip"
                            onClick={() => {
                              setPhrase(suggestion);
                              setActionMessage("");
                            }}
                          >
                            {suggestion}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div
                  className="tt-card"
                  style={{
                    padding: "clamp(20px, 4vw, 30px)",
                    background: "var(--surface-soft)",
                  }}
                >
                  <span className="tt-badge">{result.category}</span>
                  <p
                    style={{
                      margin: "16px 0 0",
                      color: "var(--text)",
                      fontSize: "clamp(22px, 4vw, 30px)",
                      lineHeight: 1.45,
                      overflowWrap: "anywhere",
                    }}
                  >
                    {result.translation}
                  </p>
                </div>
              )
            ) : (
              <div className="tt-empty" style={{ padding: "22px 18px" }}>
                <div className="tt-empty__icon" aria-hidden="true">
                  ↔
                </div>
                <h3>
                  {loading
                    ? "Working on your translation"
                    : "Your translation will appear here"}
                </h3>
                <p style={{ marginBottom: 0 }}>
                  {loading
                    ? "One moment while we find the right words."
                    : "Enter a phrase above to get started."}
                </p>
              </div>
            )}
            {actionMessage && (
              <p
                className="tt-muted"
                role="status"
                style={{ margin: 0, fontSize: 12 }}
              >
                {actionMessage}
              </p>
            )}
          </section>
        </div>

        <button
          type="submit"
          disabled={loading || !phrase.trim()}
          className="tt-button tt-button--primary"
          aria-busy={loading}
        >
          {loading ? "Translating…" : "Translate phrase"}
        </button>
      </form>

      <section
        className="tt-card tt-card__body"
        style={{ marginTop: 20 }}
        aria-labelledby="quick-phrases-heading"
      >
        <div
          className="tt-row tt-row--between"
          style={{ alignItems: "baseline", marginBottom: 13 }}
        >
          <h2 id="quick-phrases-heading" className="tt-card__title">
            Useful travel phrases
          </h2>
          <span className="tt-muted" style={{ fontSize: 12 }}>
            Tap to add to your phrase
          </span>
        </div>
        <div className="tt-row" style={{ flexWrap: "wrap", gap: 9 }}>
          {SAMPLE_PHRASES.map((sample) => (
            <button
              key={sample}
              type="button"
              className="tt-chip"
              onClick={() => {
                setPhrase(sample);
                setDirection("en-am");
                setError("");
                setResult(null);
                setActionMessage("");
              }}
            >
              {sample}
            </button>
          ))}
        </div>
      </section>
    </main>
  );
}
