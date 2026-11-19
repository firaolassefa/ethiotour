"use client";

import Link from "next/link";
import { useAuth } from "@/lib/auth";

type IconName =
  | "map"
  | "sparkles"
  | "calendar"
  | "search"
  | "clipboard"
  | "message"
  | "globe";

type QuickLink = {
  href: string;
  label: string;
  icon: IconName;
  desc: string;
  category: string;
  accent: string;
};

const QUICK_LINKS: QuickLink[] = [
  {
    href: "/tourist/destinations",
    label: "Explore Destinations",
    icon: "map",
    desc: "Discover Ethiopian tourist spots",
    category: "Discover",
    accent: "bg-teal-50 text-teal-700 ring-teal-100",
  },
  {
    href: "/tourist/recommendations",
    label: "AI Recommendations",
    icon: "sparkles",
    desc: "Personalized picks for you",
    category: "Discover",
    accent: "bg-violet-50 text-violet-700 ring-violet-100",
  },
  {
    href: "/tourist/planner",
    label: "Trip Planner",
    icon: "calendar",
    desc: "Generate a day-by-day itinerary",
    category: "Plan",
    accent: "bg-amber-50 text-amber-700 ring-amber-100",
  },
  {
    href: "/tourist/search",
    label: "Search Services",
    icon: "search",
    desc: "Find hotels, tours & transport",
    category: "Discover",
    accent: "bg-sky-50 text-sky-700 ring-sky-100",
  },
  {
    href: "/tourist/bookings",
    label: "My Bookings",
    icon: "clipboard",
    desc: "View and manage reservations",
    category: "Your travel",
    accent: "bg-rose-50 text-rose-700 ring-rose-100",
  },
  {
    href: "/tourist/chatbot",
    label: "AI Chatbot",
    icon: "message",
    desc: "Ask tourism questions",
    category: "Get help",
    accent: "bg-indigo-50 text-indigo-700 ring-indigo-100",
  },
  {
    href: "/tourist/language",
    label: "Translator",
    icon: "globe",
    desc: "Amharic ↔ English phrases",
    category: "Get help",
    accent: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  },
];

function QuickLinkIcon({ name }: { name: IconName }) {
  const shared = {
    "aria-hidden": true as const,
    className: "h-6 w-6",
    fill: "none",
    stroke: "currentColor",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    strokeWidth: 1.7,
    viewBox: "0 0 24 24",
  };

  switch (name) {
    case "map":
      return (
        <svg {...shared}>
          <path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Z" />
          <path d="M9 3v15m6-12v15" />
        </svg>
      );
    case "sparkles":
      return (
        <svg {...shared}>
          <path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3Z" />
          <path d="m19 14 .9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14ZM5 2l.7 1.8L7.5 4.5l-1.8.7L5 7l-.7-1.8-1.8-.7 1.8-.7L5 2Z" />
        </svg>
      );
    case "calendar":
      return (
        <svg {...shared}>
          <rect x="3.5" y="5" width="17" height="16" rx="2" />
          <path d="M7.5 3v4m9-4v4M3.5 9.5h17M8 13h2m4 0h2m-8 4h2" />
        </svg>
      );
    case "search":
      return (
        <svg {...shared}>
          <circle cx="10.8" cy="10.8" r="6.8" />
          <path d="m16 16 4.5 4.5" />
        </svg>
      );
    case "clipboard":
      return (
        <svg {...shared}>
          <rect x="5" y="4.5" width="14" height="17" rx="2" />
          <path d="M9 4.5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2H9v-2Zm-.5 7h7m-7 4h7" />
        </svg>
      );
    case "message":
      return (
        <svg {...shared}>
          <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l-2 2v-7.5a7.5 7.5 0 1 1 17-2Z" />
          <path d="M8 11h.01M12 11h.01M16 11h.01" />
        </svg>
      );
    case "globe":
      return (
        <svg {...shared}>
          <circle cx="12" cy="12" r="9" />
          <path d="M3.5 9h17M3.5 15h17M12 3a14 14 0 0 1 0 18m0-18a14 14 0 0 0 0 18" />
        </svg>
      );
  }
}

export default function TouristDashboardPage() {
  const { user } = useAuth();

  return (
    <main className="min-h-full bg-slate-50/70 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <section className="relative isolate mb-8 overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-teal-950 to-emerald-900 px-6 py-8 text-white shadow-lg shadow-teal-950/10 sm:px-9 sm:py-10 lg:mb-10 lg:px-12 lg:py-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-28 -z-10 h-80 w-80 rounded-full bg-teal-400/15 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-40 right-1/4 -z-10 h-72 w-72 rounded-full bg-emerald-300/10 blur-3xl"
          />
          <div className="relative max-w-3xl">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-teal-100">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-teal-300"
              />
              Your travel workspace
            </p>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-[2.75rem]">
              Welcome back, {user?.name ?? "Traveler"}
              <span aria-hidden="true" className="ml-2 inline-block">
                👋
              </span>
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-7 text-teal-50/80 sm:text-lg">
              Where would you like to explore in Ethiopia today?
            </p>
          </div>
        </section>

        <section aria-labelledby="travel-shortcuts-heading">
          <div className="mb-5 flex flex-col gap-1 sm:mb-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-700">
                Make it yours
              </p>
              <h2
                id="travel-shortcuts-heading"
                className="mt-1 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl"
              >
                Where to next?
              </h2>
            </div>
            <p className="text-sm text-slate-500">
              Everything you need for your Ethiopia journey
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {QUICK_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="group relative flex min-h-[190px] flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-1 hover:border-teal-200 hover:shadow-lg hover:shadow-slate-900/5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-500/25 focus-visible:ring-offset-2 motion-reduce:transform-none motion-reduce:transition-none"
              >
                <div className="mb-5 flex items-start justify-between gap-3">
                  <span
                    className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl ring-1 ring-inset ${item.accent}`}
                  >
                    <QuickLinkIcon name={item.icon} />
                  </span>
                  <span className="rounded-full bg-slate-50 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-slate-500">
                    {item.category}
                  </span>
                </div>
                <div className="mt-auto pr-5">
                  <h3 className="text-base font-semibold tracking-tight text-slate-900 transition-colors group-hover:text-teal-800">
                    {item.label}
                  </h3>
                  <p className="mt-1.5 text-sm leading-5 text-slate-500">
                    {item.desc}
                  </p>
                </div>
                <span
                  aria-hidden="true"
                  className="absolute bottom-5 right-5 text-slate-300 transition-all duration-200 group-hover:translate-x-1 group-hover:text-teal-700 motion-reduce:transition-none"
                >
                  <svg
                    className="h-5 w-5"
                    fill="none"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="1.8"
                    viewBox="0 0 24 24"
                  >
                    <path d="M5 12h14m-6-6 6 6-6 6" />
                  </svg>
                </span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
