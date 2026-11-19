"use client";

import React, { useState, useRef, useEffect } from "react";
import api from "@/lib/api";

interface Message {
  role: "USER" | "ASSISTANT";
  content: string;
  failed?: boolean;
  retryText?: string;
}

const QUICK_PROMPTS = [
  "What are the best destinations in Ethiopia?",
  "Tell me about Lalibela",
  "What's the weather like in Simien Mountains?",
  "Give me Amharic phrases for travelers",
  "Is Ethiopia safe for tourists?",
  "What Ethiopian food should I try?",
];

/** Lightweight markdown renderer — bold, bullets, tables, line breaks */
function renderContent(text: string) {
  const lines = text.split("\n");
  const elements: React.ReactNode[] = [];
  let tableBuffer: string[] = [];
  let inTable = false;

  const flushTable = (key: string) => {
    if (tableBuffer.length < 2) {
      tableBuffer = [];
      inTable = false;
      return;
    }
    const rows = tableBuffer.map((r) =>
      r
        .split("|")
        .map((c) => c.trim())
        .filter(Boolean),
    );
    const header = rows[0] ?? [];
    const body = rows.slice(2); // skip separator row
    elements.push(
      <div
        key={key}
        className="my-2 overflow-x-auto rounded-lg border border-[var(--line)] text-xs"
      >
        <table className="w-full">
          <thead className="bg-[var(--surface-soft)]">
            <tr>
              {header.map((h, i) => (
                <th
                  key={i}
                  className="px-3 py-2 text-left font-semibold text-[var(--text)]"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {body.map((row, i) => (
              <tr key={i} className="border-t border-[var(--line)]">
                {row.map((cell, j) => (
                  <td key={j} className="px-3 py-2 text-[var(--muted)]">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>,
    );
    tableBuffer = [];
    inTable = false;
  };

  lines.forEach((line, i) => {
    // Detect table rows
    if (line.startsWith("|")) {
      inTable = true;
      tableBuffer.push(line);
      return;
    }
    if (inTable) flushTable(`table-${i}`);

    // Bold: **text**
    const parseBold = (raw: string) =>
      raw
        .split(/(\*\*[^*]+\*\*)/)
        .map((part, j) =>
          part.startsWith("**") && part.endsWith("**") ? (
            <strong key={j}>{part.slice(2, -2)}</strong>
          ) : (
            <span key={j}>{part}</span>
          ),
        );

    if (line.startsWith("# ")) {
      elements.push(
        <h2 key={i} className="mt-3 mb-1 text-base font-bold">
          {parseBold(line.slice(2))}
        </h2>,
      );
      return;
    }
    if (line.startsWith("## ")) {
      elements.push(
        <h3 key={i} className="mt-2 mb-1 text-sm font-bold">
          {parseBold(line.slice(3))}
        </h3>,
      );
      return;
    }
    if (line.startsWith("• ") || line.startsWith("- ")) {
      elements.push(
        <div key={i} className="mt-0.5 ml-1 flex gap-2">
          <span
            aria-hidden="true"
            className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-current opacity-50"
          />
          <span>{parseBold(line.slice(2))}</span>
        </div>,
      );
      return;
    }
    if (line === "") {
      elements.push(<div key={i} className="h-1.5" />);
      return;
    }
    elements.push(<div key={i}>{parseBold(line)}</div>);
  });

  if (inTable) flushTable("table-end");
  return elements;
}

export default function ChatbotPage() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "ASSISTANT",
      content:
        "Hello! I'm your Ethiopian tourism assistant 🦁\n\nAsk me anything about destinations, travel planning, local culture, food, safety, or logistics. How can I help you today?",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function send(text: string) {
    const userMsg = text.trim();
    if (!userMsg || loading) return;
    setInput("");
    setMessages((m) => [...m, { role: "USER", content: userMsg }]);
    setLoading(true);

    try {
      const res = await api.post("/ai/chat", {
        sessionId: sessionId ?? undefined,
        message: userMsg,
      });
      const { sessionId: sid, reply } = res.data.data as {
        sessionId: string;
        reply: string;
      };
      setSessionId(sid);
      setMessages((m) => [...m, { role: "ASSISTANT", content: reply }]);
    } catch {
      setMessages((m) => [
        ...m,
        {
          role: "ASSISTANT",
          content:
            "I couldn't reach the live AI assistant, so I don't want to guess or repeat a canned answer. Please try again shortly, or contact the site administrator if this keeps happening.",
          failed: true,
          retryText: userMsg,
        },
      ]);
    } finally {
      setLoading(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void send(input);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void send(input);
    }
  }

  return (
    <main className="chat-page flex min-h-0 flex-1 flex-col overflow-hidden bg-[var(--page)] text-[var(--text)]">
      <header className="z-10 shrink-0 border-b border-[var(--line)] bg-[var(--surface)]/95 shadow-sm backdrop-blur">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <div
              aria-hidden="true"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[var(--accent-soft)] text-2xl text-[var(--accent-strong)]"
            >
              🦁
            </div>
            <div className="min-w-0">
              <p className="tt-kicker mb-1">Your Ethiopia travel companion</p>
              <h1 className="truncate font-[var(--font-display)] text-xl font-semibold tracking-tight sm:text-2xl">
                AI Tourism Assistant
              </h1>
              <p className="mt-0.5 text-xs text-[var(--muted)]">
                Destinations, culture, food &amp; travel planning
              </p>
            </div>
          </div>
          <span className="tt-badge hidden shrink-0 sm:inline-flex">
            Ethiopia guide
          </span>
        </div>
      </header>

      <section
        className="flex min-h-0 flex-1 flex-col overflow-hidden"
        aria-label="Chat with the Ethiopia travel assistant"
      >
        <div
          className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-7"
          role="log"
          aria-label="Conversation"
          aria-live="polite"
          aria-relevant="additions text"
          aria-busy={loading}
        >
          <div className="chat-page__messages mx-auto flex w-full max-w-3xl flex-col gap-5">
            {messages.map((msg, i) => {
              const isAssistant = msg.role === "ASSISTANT";
              const isWelcome = i === 0 && isAssistant && messages.length === 1;

              return (
                <article
                  key={i}
                  aria-label={
                    isAssistant ? "Assistant message" : "Your message"
                  }
                  className={`flex items-end gap-2.5 sm:gap-3 ${isAssistant ? "justify-start" : "justify-end"}`}
                >
                  {isAssistant && (
                    <div
                      aria-hidden="true"
                      className="mb-1 grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-base shadow-sm"
                    >
                      🦁
                    </div>
                  )}
                  <div
                    className={
                      isWelcome
                        ? "tt-card w-full rounded-3xl border-[var(--line)] bg-[var(--surface)] px-5 py-5 shadow-sm sm:px-7 sm:py-6"
                        : `max-w-[88%] rounded-3xl px-4 py-3.5 text-sm leading-7 shadow-sm sm:max-w-[78%] sm:px-5 ${isAssistant ? "rounded-bl-md border border-[var(--line)] bg-[var(--surface)] text-[var(--text)]" : "rounded-br-md bg-[var(--accent)] text-white"}`
                    }
                  >
                    {isWelcome ? (
                      <>
                        <div className="mb-4 flex flex-wrap items-center gap-2">
                          <span className="tt-badge">Welcome</span>
                          <span className="text-xs text-[var(--muted)]">
                            A little inspiration for your journey
                          </span>
                        </div>
                        <div className="text-sm leading-7 text-[var(--text)] sm:text-base">
                          {renderContent(msg.content)}
                        </div>
                      </>
                    ) : (
                      <div className="break-words">
                        {renderContent(msg.content)}
                      </div>
                    )}
                    {msg.failed && msg.retryText && (
                      <button
                        type="button"
                        className="tt-button tt-button--outline mt-3 min-h-8 px-3"
                        onClick={() => {
                          const retryText = msg.retryText!;
                          setMessages((current) =>
                            current.filter(
                              (_, index) =>
                                index !== i &&
                                !(
                                  index === i - 1 &&
                                  current[index]?.role === "USER"
                                ),
                            ),
                          );
                          void send(retryText);
                        }}
                      >
                        Try again
                      </button>
                    )}
                  </div>
                  {!isAssistant && (
                    <div
                      aria-hidden="true"
                      className="mb-1 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--terracotta)] text-[10px] font-bold text-white"
                    >
                      YOU
                    </div>
                  )}
                </article>
              );
            })}

            {loading && (
              <div
                className="flex items-end gap-3"
                role="status"
                aria-label="Assistant is preparing a response"
              >
                <div
                  aria-hidden="true"
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-base shadow-sm"
                >
                  🦁
                </div>
                <div className="flex h-12 items-center gap-1.5 rounded-3xl rounded-bl-md border border-[var(--line)] bg-[var(--surface)] px-5 shadow-sm">
                  <span className="h-2 w-2 animate-bounce rounded-full bg-[var(--muted)] [animation-delay:0ms]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-[var(--muted)] [animation-delay:150ms]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-[var(--muted)] [animation-delay:300ms]" />
                  <span className="sr-only">Thinking</span>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        </div>

        {messages.length === 1 && (
          <section
            className="shrink-0 border-t border-[var(--line)] bg-[var(--page)]/80 px-4 py-3 sm:px-6 sm:py-4"
            aria-labelledby="quick-prompts-title"
          >
            <div className="mx-auto w-full max-w-3xl">
              <div className="mb-2.5 flex items-center gap-2">
                <span aria-hidden="true" className="text-[var(--terracotta)]">
                  ✦
                </span>
                <h2
                  id="quick-prompts-title"
                  className="text-xs font-bold text-[var(--text)]"
                >
                  Not sure where to start?
                </h2>
                <span className="text-xs text-[var(--muted)]">Try asking</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void send(prompt)}
                    className="tt-chip min-h-9 text-left"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}
      </section>

      <footer className="z-10 shrink-0 border-t border-[var(--line)] bg-[var(--surface)] px-4 py-3 shadow-[0_-8px_24px_rgba(22,44,31,0.05)] sm:px-6 sm:py-4">
        <div className="mx-auto w-full max-w-3xl">
          <form
            onSubmit={handleSubmit}
            className="flex items-end gap-2.5 sm:gap-3"
          >
            <label className="sr-only" htmlFor="travel-message">
              Your travel question
            </label>
            <textarea
              id="travel-message"
              ref={inputRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask anything about traveling in Ethiopia…"
              disabled={loading}
              aria-describedby="chat-input-help"
              className="tt-field min-h-[52px] flex-1 resize-none py-3 text-sm leading-6 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="tt-button tt-button--primary min-h-[52px] w-[52px] shrink-0 rounded-xl p-0 disabled:opacity-50"
              aria-label="Send message"
              title="Send message"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                className="h-5 w-5"
              >
                <path
                  d="M4 12 20 4l-5 16-3-7-8-1Z"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="m12 13 4-4"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </form>
          <p
            id="chat-input-help"
            className="mt-2 text-center text-[11px] text-[var(--muted)]"
          >
            Press Enter to send · Shift + Enter for a new line. Verify critical
            travel information before you go.
          </p>
        </div>
      </footer>
    </main>
  );
}
