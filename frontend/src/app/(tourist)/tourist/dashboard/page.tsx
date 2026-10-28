"use client";

import Link from "next/link";
import { useAuth } from "@/lib/auth";

const QUICK_LINKS = [
  { href: "/tourist/destinations", label: "Explore Destinations", icon: "🗺️", desc: "Discover Ethiopian tourist spots" },
  { href: "/tourist/recommendations", label: "AI Recommendations", icon: "✨", desc: "Personalized picks for you" },
  { href: "/tourist/planner", label: "Trip Planner", icon: "📅", desc: "Generate a day-by-day itinerary" },
  { href: "/tourist/search", label: "Search Services", icon: "🔍", desc: "Find hotels, tours & transport" },
  { href: "/tourist/bookings", label: "My Bookings", icon: "📋", desc: "View and manage reservations" },
  { href: "/tourist/chatbot", label: "AI Chatbot", icon: "💬", desc: "Ask tourism questions" },
  { href: "/tourist/language", label: "Translator", icon: "🌐", desc: "Amharic ↔ English phrases" },
];

export default function TouristDashboardPage() {
  const { user } = useAuth();

  return (
    <div className="p-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">
          Welcome back, {user?.name ?? "Traveler"} 👋
        </h1>
        <p className="mt-2 text-gray-500">
          Where would you like to explore in Ethiopia today?
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {QUICK_LINKS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="group rounded-xl border border-gray-100 bg-white p-5 shadow-sm transition hover:border-primary-300 hover:shadow-md"
          >
            <div className="mb-3 text-3xl">{item.icon}</div>
            <h2 className="font-semibold text-gray-800 group-hover:text-primary-600">
              {item.label}
            </h2>
            <p className="mt-1 text-sm text-gray-500">{item.desc}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
