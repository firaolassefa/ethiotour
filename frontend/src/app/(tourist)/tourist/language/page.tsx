"use client";

import { useState, useRef, useEffect } from "react";
import { getAccessToken } from "@/lib/auth";

type Direction = "en-am" | "am-en";

const QUICK_PHRASES = [
  "Hello",
  "Thank you",
  "How much?",
  "Where is the hotel?",
  "I need help",
  "Call a doctor",
  "Good morning",
  "I am lost",
  "I want coffee",
  "How are you?",
];

// Translate using Google Translate's public endpoint (browser-side, no API key needed)
async function googleTranslate(text: string, direction: Direction): Promise<string> {
  const sl = direction === "en-am" ? "en" : "am";
  const tl = direction === "en-am" ? "am" : "en";
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${tl}&dt=t&q=${encodeURIComponent(text)}`;

  const res = await fetch(url);
  if (!res.ok) throw new Error("Translation request failed");

  // Response: [[[translated, original, ...], ...], ...]
  const data = await res.json() as Array<Array<Array<string>>>;
  const translated = data?.[0]?.map((chunk) => chunk?.[0] ?? "").join("").trim();
  if (!translated) throw new Error("Empty translation");
  return translated;
}

export default function LanguagePage() {
  const [inputText, setInputText] = useState("");
  const [outputText, setOutputText] = useState("");
  const [direction, setDirection] = useState<Direction>("en-am");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const MAX_CHARS = 500;

  const fromLang = direction === "en-am" ? "English" : "Amharic · አማርኛ";
  const toLang   = direction === "en-am" ? "Amharic · አማርኛ" : "English";

  // Auto-translate as user types (debounced 600ms)
  useEffect(() => {
    if (!inputText.trim()) {
      setOutputText("");
      setError("");
      return;
    }
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => runTranslate(inputText.trim()), 600);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inputText, direction]);

  async function runTranslate(text: string) {
    setLoading(true);
    setError("");
    setOutputText("");
    try {
      const result = await googleTranslate(text, direction);
      setOutputText(result);
    } catch {
      setError("Translation failed. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  function handleSwap() {
    setDirection(d => d === "en-am" ? "am-en" : "en-am");
    setInputText(outputText);
    setOutputText(inputText);
    setError("");
  }

  function handleClear() {
    setInputText("");
    setOutputText("");
    setError("");
  }

  async function handleCopy() {
    if (!outputText) return;
    try {
      await navigator.clipboard.writeText(outputText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* ignore */ }
  }

  function handleListen(text: string, lang: "en" | "am") {
    if (!text) return;

    if (lang === "am") {
      // Amharic: use backend TTS proxy (browser fetch of Google is blocked)
      const token = getAccessToken() ?? "";
      const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
      const url = `${apiBase}/api/v1/language/tts?lang=am&text=${encodeURIComponent(text)}`;
      fetch(url, { headers: { Authorization: `Bearer ${token}` } })
        .then(r => {
          if (!r.ok) throw new Error("TTS failed");
          return r.blob();
        })
        .then(blob => {
          const audio = new Audio(URL.createObjectURL(blob));
          audio.play();
        })
        .catch(() => {
          // silent fail — nothing plays but no crash
        });
      return;
    }

    // English — use browser speech synthesis
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US";
    window.speechSynthesis.speak(u);
  }

  function handleQuickPhrase(phrase: string) {
    setDirection("en-am");
    setInputText(phrase);
    setOutputText("");
    setError("");
  }

  const inputLang: "en" | "am"  = direction === "en-am" ? "en" : "am";
  const outputLang: "en" | "am" = direction === "en-am" ? "am" : "en";

  return (
    <div style={{ padding: "24px 20px", maxWidth: 920, margin: "0 auto" }}>

      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 26, fontWeight: 700, margin: "0 0 6px", color: "var(--text)" }}>
          🌐 Translator
        </h1>
        <p style={{ color: "var(--muted)", margin: 0, fontSize: 14 }}>
          Translate anything between English and Amharic instantly
        </p>
      </div>

      {/* Main card */}
      <div style={{
        background: "var(--surface)",
        border: "1px solid var(--line)",
        borderRadius: 16,
        overflow: "hidden",
        boxShadow: "0 2px 12px var(--hero-shadow)",
      }}>

        {/* Language bar */}
        <div style={{
          display: "flex",
          alignItems: "center",
          borderBottom: "1px solid var(--line)",
          background: "var(--surface-soft)",
        }}>
          <div style={{ flex: 1, padding: "13px 20px", fontWeight: 600, fontSize: 14, color: "var(--accent)" }}>
            {fromLang}
          </div>

          {/* Swap button */}
          <button
            onClick={handleSwap}
            title="Swap languages"
            style={{
              width: 40, height: 40, borderRadius: "50%",
              border: "1px solid var(--line)", background: "var(--surface)",
              cursor: "pointer", display: "flex", alignItems: "center",
              justifyContent: "center", fontSize: 18, flexShrink: 0,
              color: "var(--text)", transition: "background 0.15s",
            }}
            onMouseEnter={e => (e.currentTarget.style.background = "var(--accent-soft)")}
            onMouseLeave={e => (e.currentTarget.style.background = "var(--surface)")}
          >
            ⇄
          </button>

          <div style={{ flex: 1, padding: "13px 20px", fontWeight: 600, fontSize: 14, color: "var(--accent)", textAlign: "right" }}>
            {toLang}
          </div>
        </div>

        {/* Two panels */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr" }}>

          {/* Input */}
          <div style={{ position: "relative", borderRight: "1px solid var(--line)" }}>
            <textarea
              value={inputText}
              onChange={e => { if (e.target.value.length <= MAX_CHARS) setInputText(e.target.value); }}
              placeholder={direction === "en-am" ? "Enter text…" : "ጽሑፍ ያስገቡ…"}
              rows={6}
              style={{
                width: "100%", padding: "18px 20px 44px",
                border: "none", outline: "none", resize: "none",
                fontSize: 18, lineHeight: 1.6,
                background: "transparent", color: "var(--text)", fontFamily: "inherit",
              }}
            />
            <div style={{
              position: "absolute", bottom: 0, left: 0, right: 0,
              padding: "6px 12px", display: "flex", alignItems: "center",
              justifyContent: "space-between",
              borderTop: "1px solid var(--line)", background: "var(--surface)",
            }}>
              <span style={{ fontSize: 12, color: "var(--muted)" }}>{inputText.length}/{MAX_CHARS}</span>
              <div style={{ display: "flex", gap: 6 }}>
                {inputText && (
                  <button onClick={() => handleListen(inputText, inputLang)} title="Listen" style={iconBtn}>🔊</button>
                )}
                {inputText && (
                  <button onClick={handleClear} title="Clear" style={iconBtn}>✕</button>
                )}
              </div>
            </div>
          </div>

          {/* Output */}
          <div style={{
            position: "relative",
            background: loading ? "var(--surface-soft)" : outputText ? "var(--accent-soft)" : "var(--surface-soft)",
            minHeight: 160,
          }}>
            <div style={{
              padding: "18px 20px 44px",
              fontSize: 18, lineHeight: 1.6,
              color: loading ? "var(--muted)" : error ? "var(--terracotta)" : "var(--accent-strong)",
              fontWeight: outputText && !loading ? 500 : 400,
              minHeight: 120, whiteSpace: "pre-wrap", wordBreak: "break-word",
            }}>
              {loading
                ? "Translating…"
                : error
                ? error
                : outputText || <span style={{ color: "var(--muted)", fontSize: 15 }}>Translation will appear here</span>
              }
            </div>

            {outputText && !loading && (
              <div style={{
                position: "absolute", bottom: 0, left: 0, right: 0,
                padding: "6px 12px", display: "flex", alignItems: "center",
                justifyContent: "flex-end", gap: 6,
                borderTop: "1px solid var(--line)", background: "var(--accent-soft)",
              }}>
                <button onClick={() => handleListen(outputText, outputLang)} title="Listen" style={iconBtn}>🔊</button>
                <button onClick={handleCopy} title="Copy" style={iconBtn}>{copied ? "✅" : "📋"}</button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Quick phrases */}
      <div style={{ marginTop: 28 }}>
        <p style={{ fontSize: 13, fontWeight: 600, color: "var(--muted)", marginBottom: 10, textTransform: "uppercase", letterSpacing: "0.05em" }}>
          Quick phrases
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {QUICK_PHRASES.map(phrase => (
            <button
              key={phrase}
              onClick={() => handleQuickPhrase(phrase)}
              style={{
                padding: "7px 14px", borderRadius: 20,
                border: "1px solid var(--line)", background: "var(--surface)",
                color: "var(--text)", fontSize: 13, cursor: "pointer", transition: "all 0.15s",
              }}
              onMouseEnter={e => { e.currentTarget.style.background = "var(--accent-soft)"; e.currentTarget.style.borderColor = "var(--accent)"; e.currentTarget.style.color = "var(--accent)"; }}
              onMouseLeave={e => { e.currentTarget.style.background = "var(--surface)"; e.currentTarget.style.borderColor = "var(--line)"; e.currentTarget.style.color = "var(--text)"; }}
            >
              {phrase}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

const iconBtn: React.CSSProperties = {
  background: "none", border: "none", cursor: "pointer",
  fontSize: 16, padding: "2px 6px", borderRadius: 6, opacity: 0.75,
};
