"use client";

import { useState, useEffect } from "react";
import api from "@/lib/api";
import { splitPrice } from "@/lib/price";

interface Listing {
  id: string;
  name: string;
  category: string;
  price: number;
  status: string;
  rejectionReason?: string;
  createdAt: string;
  provider: { businessName: string; status: string };
  destination?: { name: string; region: string };
  _count?: { bookings: number };
}

type Tab = "pending" | "all";

const STATUS_COLORS: Record<string, string> = {
  ACTIVE: "bg-green-100 text-green-700",
  PENDING: "bg-yellow-100 text-yellow-700",
  REJECTED: "bg-red-100 text-red-700",
};

export default function AdminListingsPage() {
  const [pending, setPending] = useState<Listing[]>([]);
  const [allListings, setAllListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("pending");
  const [rejectModal, setRejectModal] = useState<{ id: string; name: string } | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => { void load(); }, []);

  async function load() {
    setLoading(true);
    try {
      const [pendingRes, allRes] = await Promise.all([
        api.get("/admin/listings/pending"),
        api.get("/admin/listings"),
      ]);
      setPending(pendingRes.data.data as Listing[]);
      setAllListings(allRes.data.data as Listing[]);
    } catch { /* silent */ }
    finally { setLoading(false); }
  }

  async function handleApprove(id: string) {
    setActionLoading(true);
    try { await api.patch(`/admin/listings/${id}/approve`); void load(); }
    catch { alert("Could not approve listing."); }
    finally { setActionLoading(false); }
  }

  async function handleReject() {
    if (!rejectModal || !rejectReason.trim()) return;
    setActionLoading(true);
    try {
      await api.patch(`/admin/listings/${rejectModal.id}/reject`, { reason: rejectReason });
      setRejectModal(null); setRejectReason(""); void load();
    } catch { alert("Could not reject listing."); }
    finally { setActionLoading(false); }
  }

  if (loading) {
    return <div className="flex h-64 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-4 border-red-300 border-t-red-600" /></div>;
  }

  const displayList = tab === "pending" ? pending : allListings;

  return (
    <div className="p-6">
      <h1 className="mb-6 text-2xl font-bold text-gray-900">📋 Service Listings</h1>

      <div className="mb-4 flex gap-2">
        <button onClick={() => setTab("pending")}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition ${tab === "pending" ? "bg-red-600 text-white" : "bg-white text-gray-600 hover:bg-gray-100"}`}>
          ⏳ Pending Approval ({pending.length})
        </button>
        <button onClick={() => setTab("all")}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition ${tab === "all" ? "bg-red-600 text-white" : "bg-white text-gray-600 hover:bg-gray-100"}`}>
          📋 All Listings ({allListings.length})
        </button>
      </div>

      {displayList.length === 0 ? (
        <p className="py-12 text-center text-gray-400">{tab === "pending" ? "No listings pending approval. ✅" : "No listings found."}</p>
      ) : (
        <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead className="border-b bg-gray-50 text-left text-gray-500">
              <tr>
                <th className="px-4 py-3 font-medium">Listing</th>
                <th className="px-4 py-3 font-medium">Provider</th>
                <th className="px-4 py-3 font-medium">Destination</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Price</th>
                <th className="px-4 py-3 font-medium">Bookings</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {displayList.map((l) => (
                <tr key={l.id} className="border-b last:border-0 hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-gray-800">{l.name}</p>
                    <p className="text-xs text-gray-400">{new Date(l.createdAt).toLocaleDateString()}</p>
                    {l.rejectionReason && <p className="text-xs text-red-400 mt-0.5">{l.rejectionReason}</p>}
                  </td>
                  <td className="px-4 py-3 text-gray-600">{l.provider.businessName}</td>
                  <td className="px-4 py-3 text-gray-500">{l.destination ? `${l.destination.name}, ${l.destination.region}` : "—"}</td>
                  <td className="px-4 py-3 text-gray-500">{l.category.replace("_", " ")}</td>
                  <td className="px-4 py-3">
                    <span className="font-medium">{splitPrice(l.price).usd}</span>
                    <span className="block text-xs text-gray-400">{splitPrice(l.price).etb}</span>
                  </td>
                  <td className="px-4 py-3 text-gray-500">{l._count?.bookings ?? 0}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_COLORS[l.status] ?? ""}`}>{l.status}</span>
                  </td>
                  <td className="px-4 py-3">
                    {l.status === "PENDING" && (
                      <div className="flex gap-2">
                        <button onClick={() => handleApprove(l.id)} disabled={actionLoading}
                          className="rounded bg-green-500 px-3 py-1 text-xs font-semibold text-white hover:bg-green-600 disabled:opacity-60">✓ Approve</button>
                        <button onClick={() => { setRejectModal({ id: l.id, name: l.name }); setRejectReason(""); }}
                          className="rounded border border-red-300 px-3 py-1 text-xs text-red-600 hover:bg-red-50">✕ Reject</button>
                      </div>
                    )}
                    {l.status === "ACTIVE" && (
                      <button onClick={() => { setRejectModal({ id: l.id, name: l.name }); setRejectReason(""); }}
                        className="rounded border border-red-300 px-3 py-1 text-xs text-red-600 hover:bg-red-50">Deactivate</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {rejectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="mb-4 text-lg font-bold text-gray-900">Reject: {rejectModal.name}</h2>
            <textarea rows={3} value={rejectReason} onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Reason for rejection…"
              className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-red-400 focus:outline-none" />
            <div className="mt-4 flex gap-3">
              <button onClick={handleReject} disabled={actionLoading || !rejectReason.trim()}
                className="flex-1 rounded-lg bg-red-600 py-2 font-semibold text-white hover:bg-red-700 disabled:opacity-60">
                {actionLoading ? "…" : "Confirm"}
              </button>
              <button onClick={() => setRejectModal(null)}
                className="flex-1 rounded-lg border border-gray-300 py-2 text-gray-600 hover:bg-gray-50">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
