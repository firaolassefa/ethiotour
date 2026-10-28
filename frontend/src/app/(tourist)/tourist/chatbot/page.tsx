"use client";

import React, { useState, useRef, useEffect } from "react";
import api from "@/lib/api";

interface Message {
  role: "USER" | "ASSISTANT";
  content: string;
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
    if (tableBuffer.length < 2) { tableBuffer = []; inTable = false; return; }
    const rows = tableBuffer.map((r) => r.split("|").map((c) => c.trim()).filter(Boolean));
    const header = rows[0] ?? [];
    const body = rows.slice(2); // skip separator row
    elements.push(
      <div key={key} className="my-2 overflow-x-auto rounded-lg border border-gray-200 text-xs">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>{header.map((h, i) => <th key={i} className="px-3 py-2 text-left font-semibold text-gray-700">{h}</th>)}</tr>
          </thead>
          <tbody>
            {body.map((row, i) => (
              <tr key={i} className="border-t border-gray-100">
                {row.map((cell, j) => <td key={j} className="px-3 py-2 text-gray-600">{cell}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
    tableBuffer = []; inTable = false;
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
      raw.split(/(\*\*[^*]+\*\*)/).map((part, j) =>
        part.startsWith("**") && part.endsWith("**")
          ? <strong key={j}>{part.slice(2, -2)}</strong>
          : <span key={j}>{part}</span>
      );

    if (line.startsWith("# "))  { elements.push(<h2 key={i} className="mt-3 mb-1 text-base font-bold">{parseBold(line.slice(2))}</h2>); return; }
    if (line.startsWith("## ")) { elements.push(<h3 key={i} className="mt-2 mb-1 text-sm font-bold">{parseBold(line.slice(3))}</h3>); return; }
    if (line.startsWith("• ") || line.startsWith("- ")) {
      elements.push(
        <div key={i} className="flex gap-2 mt-0.5 ml-1">
          <span className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-current opacity-50" />
          <span>{parseBold(line.slice(2))}</span>
        </div>
      );
      return;
    }
    if (line === "") { elements.push(<div key={i} className="h-1.5" />); return; }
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
            "Sorry, I'm having trouble connecting right now. Please try again in a moment.",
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
    <div className="flex h-[calc(100vh-4rem)] flex-col bg-gray-50">

      {/* Header */}
      <div className="flex items-center gap-3 border-b bg-white px-6 py-4 shadow-sm">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-100 text-xl">
          🤖
        </div>
        <div>
          <h1 className="font-bold text-gray-900">AI Tourism Assistant</h1>
          <p className="text-xs text-green-500 font-medium">● Online</p>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-6 md:px-8">
        <div className="mx-auto max-w-3xl space-y-6">
          {messages.map((msg, i) => (
            <div
              key={i}
              className={`flex gap-3 ${msg.role === "USER" ? "justify-end" : "justify-start"}`}
            >
              {msg.role === "ASSISTANT" && (
                <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-primary-100 text-sm">
                  🦁
                </div>
              )}
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
                  msg.role === "USER"
                    ? "rounded-br-sm bg-primary-500 text-white"
                    : "rounded-bl-sm bg-white text-gray-800 border border-gray-100"
                }`}
              >
                {renderContent(msg.content)}
              </div>
              {msg.role === "USER" && (
                <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-primary-500 text-sm text-white font-bold">
                  You
                </div>
              )}
            </div>
          ))}

          {/* Typing indicator */}
          {loading && (
            <div className="flex gap-3 justify-start">
              <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-primary-100 text-sm">
                🦁
              </div>
              <div className="rounded-2xl rounded-bl-sm bg-white px-4 py-3 shadow-sm border border-gray-100">
                <div className="flex gap-1.5 items-center h-4">
                  <span className="h-2 w-2 animate-bounce rounded-full bg-gray-400 [animation-delay:0ms]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-gray-400 [animation-delay:150ms]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-gray-400 [animation-delay:300ms]" />
                </div>
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      {/* Quick prompts — show only when just the welcome message */}
      {messages.length === 1 && (
        <div className="border-t bg-white px-4 py-3 md:px-8">
          <p className="mb-2 text-xs font-medium text-gray-400 text-center">Quick questions</p>
          <div className="mx-auto flex max-w-3xl flex-wrap justify-center gap-2">
            {QUICK_PROMPTS.map((p) => (
              <button
                key={p}
                onClick={() => void send(p)}
                className="rounded-full border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs text-gray-600 transition hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700"
              >
                {p}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input */}
      <div className="border-t bg-white px-4 py-4 md:px-8">
        <form onSubmit={handleSubmit} className="mx-auto flex max-w-3xl gap-3">
          <textarea
            ref={inputRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask about Ethiopia travel… (Enter to send, Shift+Enter for newline)"
            disabled={loading}
            className="flex-1 resize-none rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-100 disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="flex-shrink-0 rounded-xl bg-primary-500 px-5 py-3 font-semibold text-white transition hover:bg-primary-600 disabled:opacity-50"
            aria-label="Send message"
          >
            ➤
          </button>
        </form>
        <p className="mt-1.5 text-center text-xs text-gray-400">
          AI answers are for guidance only. Always verify critical travel info.
        </p>
      </div>
    </div>
  );
}
