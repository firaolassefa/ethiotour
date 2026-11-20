"use client";

import { useState, useEffect } from "react";
import api from "@/lib/api";

interface ProviderBooking {
  id: string;
  status: string;
  startDate: string;
  endDate: string;
  guestCount: number;
  rejectionReason?: string;
  createdAt: string;
  listing: { id: string; name: string; category: string };
  tourist: { id: string; name: string; user: { email: string } };
  payment?: {
    txRef: string;
    amount: number;
    currency: string;
    status: string;
    provider: string;
    paidAt: string | null;
  };
}

const STATUS_STYLES: Record<string, string> = {
  PENDING: "bg-yellow-100 text-yellow-700",
  CONFIRMED: "bg-green-100 text-green-700",
  REJECTED: "bg-red-100 text-red-700",
  CANCELLED: "bg-gray-100 text-gray-600",
};

export default function ProviderBookingsPage() {
  const [bookings, setBookings] = useState<ProviderBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [rejectModal, setRejectModal] = useState<{ id: string } | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => { void load(); }, []);

  async function load() {
    setLoading(true);
    try {
      const res = await api.get("/provider/bookings");
      setBookings(res.data.data as ProviderBooking[]);
    } catch { /* silent */ }
    finally { setLoading(false); }
  }

  async function handleAccept(id: string) {
    setActionLoading(true);
    try {
      await api.patch(`/bookings/${id}/accept`);
      void load();
    } catch (err: unknown) {
      alert((err as { response?: { data?: { error?: { message?: string } } } })
        ?.response?.data?.error?.message ?? "Could not accept booking.");
    } finally { setActionLoading(false); }
  }

  async function handleReject() {
    if (!rejectModal || !rejectReason.trim()) return;
    setActionLoading(true);
    try {
      await api.patch(`/bookings/${rejectModal.id}/reject`, { reason: rejectReason });
      setRejectModal(null);
      setRejectReason("");
      void load();
    } catch (err: unknown) {
      alert((err as { response?: { data?: { error?: { message?: string } } } })
        ?.response?.data?.error?.message ?? "Could not reject booking.");
    } finally { setActionLoading(false); }
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-secondary-300 border-t-secondary-600" />
      </div>
    );
  }

  const pending = bookings.filter((b) => b.status === "PENDING");
  const others = bookings.filter((b) => b.status !== "PENDING");

  return (
    <div className="p-6">
      <h1 className="mb-6 text-2xl font-bold text-gray-900">📅 Incoming Bookings</h1>

      {bookings.length === 0 && (
        <p className="py-12 text-center text-gray-400">No bookings yet.</p>
      )}

      {pending.length > 0 && (
        <div className="mb-6">
          <h2 className="mb-3 font-semibold text-yellow-700">⏳ Pending Action ({pending.length})</h2>
          <div className="space-y-3">
            {pending.map((b) => (
              <div key={b.id} className="rounded-xl border border-yellow-200 bg-yellow-50 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-gray-800">{b.listing.name}</p>
                    <p className="text-sm text-gray-600">
                      Tourist: <span className="font-medium">{b.tourist.name}</span> · {b.tourist.user.email}
                    </p>
                    <p className="text-sm text-gray-500">
                      {new Date(b.startDate).toLocaleDateString()} → {new Date(b.endDate).toLocaleDateString()} · {b.guestCount} guest(s)
                    </p>
                    {b.payment?.status === "COMPLETED" && (
                      <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-700">
                        💰 PAID · ETB {Math.round(b.payment.amount * 57).toLocaleString()} · {b.payment.provider.replace(/_/g, " ")} · Tx: {b.payment.txRef}
                      </div>
                    )}                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleAccept(b.id)}
                      disabled={actionLoading}
                      className="rounded-lg bg-green-500 px-4 py-1.5 text-sm font-semibold text-white hover:bg-green-600 disabled:opacity-60"
                    >
                      ✓ Accept
                    </button>
                    <button
                      onClick={() => { setRejectModal({ id: b.id }); setRejectReason(""); }}
                      className="rounded-lg border border-red-300 px-4 py-1.5 text-sm font-semibold text-red-600 hover:bg-red-50"
                    >
                      ✕ Reject
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {others.length > 0 && (
        <div>
          <h2 className="mb-3 font-semibold text-gray-700">All Bookings</h2>
          <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
            <table className="w-full text-sm">
              <thead className="border-b bg-gray-50 text-left text-gray-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Tourist</th>
                  <th className="px-4 py-3 font-medium">Listing</th>
                  <th className="px-4 py-3 font-medium">Dates</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Payment</th>
                </tr>
              </thead>
              <tbody>
                {others.map((b) => (
                  <tr key={b.id} className="border-b last:border-0">
                    <td className="px-4 py-3">
                      <p className="font-medium text-gray-800">{b.tourist.name}</p>
                      <p className="text-xs text-gray-400">{b.tourist.user.email}</p>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{b.listing.name}</td>
                    <td className="px-4 py-3 text-gray-500">
                      {new Date(b.startDate).toLocaleDateString()} → {new Date(b.endDate).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_STYLES[b.status] ?? ""}`}>
                        {b.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {b.payment?.status === "COMPLETED" ? (
                        <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-bold text-green-700">
                          💰 PAID
                        </span>
                      ) : (
                        <span className="text-xs text-gray-400">Unpaid</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Reject modal */}
      {rejectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="mb-4 text-lg font-bold text-gray-900">Reject Booking</h2>
            <label className="mb-1 block text-sm font-medium text-gray-700">Reason *</label>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Please provide a reason…"
              className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-red-400 focus:outline-none"
            />
            <div className="mt-4 flex gap-3">
              <button
                onClick={handleReject}
                disabled={actionLoading || !rejectReason.trim()}
                className="flex-1 rounded-lg bg-red-500 py-2 font-semibold text-white hover:bg-red-600 disabled:opacity-60"
              >
                {actionLoading ? "Rejecting…" : "Confirm Reject"}
              </button>
              <button
                onClick={() => setRejectModal(null)}
                className="flex-1 rounded-lg border border-gray-300 py-2 text-gray-600 hover:bg-gray-50"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
