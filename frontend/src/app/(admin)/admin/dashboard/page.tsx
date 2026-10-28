"use client";

import { useState, useEffect } from "react";
import api from "@/lib/api";

interface Stats {
  totalTourists: number;
  totalProviders: number;
  listings: Record<string, number>;
  bookings: Record<string, number>;
}

interface ActivityItem {
  id: string;
  type: string;
  message: string;
  createdAt: string;
}

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void (async () => {
      try {
        const [statsRes, actRes] = await Promise.all([
          api.get("/admin/stats"),
          api.get("/admin/activity-log"),
        ]);
        setStats(statsRes.data.data as Stats);
        setActivity((actRes.data.data as ActivityItem[]).slice(0, 20));
      } catch { /* silent */ }
      finally { setLoading(false); }
    })();
  }, []);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-red-300 border-t-red-600" />
      </div>
    );
  }

  const statCards = stats
    ? [
        { label: "Total Tourists", value: stats.totalTourists, icon: "👤" },
        { label: "Service Providers", value: stats.totalProviders, icon: "🏢" },
        { label: "Active Listings", value: stats.listings["ACTIVE"] ?? 0, icon: "✅" },
        { label: "Pending Listings", value: stats.listings["PENDING"] ?? 0, icon: "⏳" },
        { label: "Total Bookings", value: Object.values(stats.bookings).reduce((a, b) => a + b, 0), icon: "📋" },
        { label: "Confirmed Bookings", value: stats.bookings["CONFIRMED"] ?? 0, icon: "✓" },
      ]
    : [];

  return (
    <div className="p-6">
      <h1 className="mb-6 text-2xl font-bold text-gray-900">📊 System Dashboard</h1>

      {/* Stats */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {statCards.map(({ label, value, icon }) => (
          <div key={label} className="rounded-xl bg-white p-5 shadow-sm">
            <div className="text-2xl">{icon}</div>
            <p className="mt-2 text-2xl font-bold text-gray-800">{value}</p>
            <p className="text-sm text-gray-500">{label}</p>
          </div>
        ))}
      </div>

      {/* Activity log */}
      <div className="rounded-xl bg-white p-5 shadow-sm">
        <h2 className="mb-4 font-semibold text-gray-800">Recent Activity</h2>
        {activity.length === 0 ? (
          <p className="text-sm text-gray-400">No activity yet.</p>
        ) : (
          <ul className="divide-y">
            {activity.map((a) => (
              <li key={a.id} className="flex items-start justify-between gap-4 py-3">
                <div>
                  <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-500 mr-2">
                    {a.type.replace(/_/g, " ")}
                  </span>
                  <span className="text-sm text-gray-700">{a.message}</span>
                </div>
                <span className="flex-shrink-0 text-xs text-gray-400">
                  {new Date(a.createdAt).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
