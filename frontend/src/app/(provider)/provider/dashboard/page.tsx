"use client";

import { useState, useEffect } from "react";
import api from "@/lib/api";

interface ListingStat {
  listingId: string;
  listingName: string;
  category: string;
  status: string;
  totalBookings: number;
  confirmedBookings: number;
  cancelledBookings: number;
  averageRating: number;
  reviewCount: number;
}

interface DashboardData {
  provider: { id: string; businessName: string; status: string };
  listings: ListingStat[];
  overallAverageRating: number;
  monthlyBookingTrend: Array<{ month: number; count: number }>;
}

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

const STATUS_STYLES: Record<string, string> = {
  PENDING: "bg-yellow-100 text-yellow-700",
  VERIFIED: "bg-green-100 text-green-700",
  REJECTED: "bg-red-100 text-red-700",
};

export default function ProviderDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void (async () => {
      try {
        const res = await api.get("/provider/dashboard");
        setData(res.data.data as DashboardData);
      } catch { /* silent */ }
      finally { setLoading(false); }
    })();
  }, []);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-secondary-300 border-t-secondary-600" />
      </div>
    );
  }

  if (!data) return <p className="p-8 text-center text-gray-400">Could not load dashboard.</p>;

  const totalBookings = data.listings.reduce((s, l) => s + l.totalBookings, 0);
  const totalConfirmed = data.listings.reduce((s, l) => s + l.confirmedBookings, 0);
  const totalCancelled = data.listings.reduce((s, l) => s + l.cancelledBookings, 0);
  const maxTrend = Math.max(...data.monthlyBookingTrend.map((m) => m.count), 1);

  return (
    <div className="p-6">
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{data.provider.businessName}</h1>
          <p className="mt-1 text-sm text-gray-500">Service Provider Dashboard</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-sm font-medium ${STATUS_STYLES[data.provider.status] ?? ""}`}>
          {data.provider.status}
        </span>
      </div>

      {data.provider.status !== "VERIFIED" && (
        <div className="mb-6 rounded-xl bg-yellow-50 p-4 text-yellow-700">
          ⏳ Your account is pending verification by an administrator. You'll be able to add listings once verified.
        </div>
      )}

      {/* Stats cards */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Total Bookings", value: totalBookings, icon: "📋" },
          { label: "Confirmed", value: totalConfirmed, icon: "✅" },
          { label: "Cancelled", value: totalCancelled, icon: "❌" },
          { label: "Avg Rating", value: data.overallAverageRating.toFixed(1) + " ★", icon: "⭐" },
        ].map(({ label, value, icon }) => (
          <div key={label} className="rounded-xl bg-white p-5 shadow-sm">
            <div className="text-2xl">{icon}</div>
            <p className="mt-2 text-2xl font-bold text-gray-800">{value}</p>
            <p className="text-sm text-gray-500">{label}</p>
          </div>
        ))}
      </div>

      {/* Monthly trend */}
      <div className="mb-6 rounded-xl bg-white p-5 shadow-sm">
        <h2 className="mb-4 font-semibold text-gray-800">Monthly Bookings ({new Date().getFullYear()})</h2>
        <div className="flex h-32 items-end gap-1">
          {data.monthlyBookingTrend.map((m) => (
            <div key={m.month} className="flex flex-1 flex-col items-center gap-1">
              <div
                className="w-full rounded-t bg-secondary-400 transition-all"
                style={{ height: `${(m.count / maxTrend) * 100}%`, minHeight: m.count > 0 ? "4px" : "0" }}
              />
              <span className="text-xs text-gray-400">{MONTHS[m.month - 1]}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Listing stats */}
      {data.listings.length > 0 && (
        <div className="rounded-xl bg-white p-5 shadow-sm">
          <h2 className="mb-4 font-semibold text-gray-800">Listing Performance</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-gray-500">
                  <th className="pb-2 font-medium">Listing</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 font-medium text-right">Bookings</th>
                  <th className="pb-2 font-medium text-right">Confirmed</th>
                  <th className="pb-2 font-medium text-right">Rating</th>
                </tr>
              </thead>
              <tbody>
                {data.listings.map((l) => (
                  <tr key={l.listingId} className="border-b last:border-0">
                    <td className="py-2.5 font-medium text-gray-800">{l.listingName}</td>
                    <td className="py-2.5">
                      <span className={`rounded-full px-2 py-0.5 text-xs ${
                        l.status === "ACTIVE" ? "bg-green-100 text-green-700" :
                        l.status === "PENDING" ? "bg-yellow-100 text-yellow-700" :
                        "bg-red-100 text-red-700"
                      }`}>{l.status}</span>
                    </td>
                    <td className="py-2.5 text-right">{l.totalBookings}</td>
                    <td className="py-2.5 text-right">{l.confirmedBookings}</td>
                    <td className="py-2.5 text-right">
                      {l.averageRating > 0 ? `${l.averageRating.toFixed(1)} ★` : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
