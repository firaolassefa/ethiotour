"use client";

import { useState, useEffect } from "react";
import api from "@/lib/api";

interface Provider {
  id: string;
  businessName: string;
  businessType: string;
  contactEmail: string;
  contactPhone: string;
  status: string;
  docUrls: string[];
  createdAt: string;
  user: { id: string; email: string; isActive: boolean };
}

const STATUS_STYLES: Record<string, string> = {
  PENDING: "bg-yellow-100 text-yellow-700",
  VERIFIED: "bg-green-100 text-green-700",
  REJECTED: "bg-red-100 text-red-700",
};

export default function AdminProvidersPage() {
  const [providers, setProviders] = useState<Provider[]>([]);
  const [loading, setLoading] = useState(true);
  const [rejectModal, setRejectModal] = useState<{ id: string; name: string } | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => { void load(); }, []);

  async function load() {
    setLoading(true);
    try {
      const res = await api.get("/admin/providers");
      setProviders(res.data.data as Provider[]);
    } catch { /* silent */ }
    finally { setLoading(false); }
  }

  async function handleVerify(id: string) {
    setActionLoading(true);
    try {
      await api.patch(`/admin/providers/${id}/verify`);
      void load();
    } catch { alert("Could not verify provider."); }
    finally { setActionLoading(false); }
  }

  async function handleReject() {
    if (!rejectModal || !rejectReason.trim()) return;
    setActionLoading(true);
    try {
      await api.patch(`/admin/providers/${rejectModal.id}/reject`, { reason: rejectReason });
      setRejectModal(null); setRejectReason("");
      void load();
    } catch { alert("Could not reject provider."); }
    finally { setActionLoading(false); }
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-red-300 border-t-red-600" />
      </div>
    );
  }

  const pending = providers.filter((p) => p.status === "PENDING");
  const others = providers.filter((p) => p.status !== "PENDING");

  return (
    <div className="p-6">
      <h1 className="mb-6 text-2xl font-bold text-gray-900">🏢 Service Providers</h1>

      {pending.length > 0 && (
        <div className="mb-6">
          <h2 className="mb-3 font-semibold text-yellow-700">⏳ Pending Verification ({pending.length})</h2>
          <div className="space-y-3">
            {pending.map((p) => (
              <div key={p.id} className="rounded-xl border border-yellow-200 bg-yellow-50 p-5">
                <div className="mb-2 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-gray-800">{p.businessName}</p>
                    <p className="text-sm text-gray-600">{p.businessType.replace("_", " ")} · {p.user.email}</p>
                    <p className="text-sm text-gray-500">{p.contactEmail} · {p.contactPhone}</p>
                    <p className="text-xs text-gray-400 mt-1">
                      Submitted: {new Date(p.createdAt).toLocaleDateString()}
                    </p>
                    {p.docUrls.length > 0 && (
                      <div className="mt-1 flex gap-2">
                        {p.docUrls.map((url, i) => (
                          <a key={i} href={url} target="_blank" rel="noopener noreferrer"
                            className="text-xs text-blue-500 underline">Doc {i + 1}</a>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => handleVerify(p.id)} disabled={actionLoading}
                      className="rounded-lg bg-green-500 px-4 py-1.5 text-sm font-semibold text-white hover:bg-green-600 disabled:opacity-60">
                      ✓ Verify
                    </button>
                    <button onClick={() => { setRejectModal({ id: p.id, name: p.businessName }); setRejectReason(""); }}
                      className="rounded-lg border border-red-300 px-4 py-1.5 text-sm font-semibold text-red-600 hover:bg-red-50">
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
        <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead className="border-b bg-gray-50 text-left text-gray-500">
              <tr>
                <th className="px-4 py-3 font-medium">Business</th>
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">Contact</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Joined</th>
              </tr>
            </thead>
            <tbody>
              {others.map((p) => (
                <tr key={p.id} className="border-b last:border-0">
                  <td className="px-4 py-3 font-medium text-gray-800">{p.businessName}</td>
                  <td className="px-4 py-3 text-gray-500">{p.businessType.replace("_", " ")}</td>
                  <td className="px-4 py-3 text-gray-500">{p.contactEmail}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_STYLES[p.status] ?? ""}`}>
                      {p.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-400">{new Date(p.createdAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {providers.length === 0 && (
        <p className="py-12 text-center text-gray-400">No service providers registered yet.</p>
      )}

      {/* Reject modal */}
      {rejectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="mb-4 text-lg font-bold text-gray-900">Reject: {rejectModal.name}</h2>
            <label className="mb-1 block text-sm font-medium text-gray-700">Reason *</label>
            <textarea rows={3} value={rejectReason} onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Provide a reason for rejection…"
              className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-red-400 focus:outline-none" />
            <div className="mt-4 flex gap-3">
              <button onClick={handleReject} disabled={actionLoading || !rejectReason.trim()}
                className="flex-1 rounded-lg bg-red-600 py-2 font-semibold text-white hover:bg-red-700 disabled:opacity-60">
                {actionLoading ? "Rejecting…" : "Confirm"}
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
