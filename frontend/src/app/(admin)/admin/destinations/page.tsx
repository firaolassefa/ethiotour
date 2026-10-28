"use client";

import { useState, useEffect } from "react";
import api from "@/lib/api";

interface Destination {
  id: string;
  name: string;
  description: string;
  category: string;
  region: string;
  latitude: number;
  longitude: number;
  images: string[];
  activities: string[];
  emergencyContacts: Array<{ name: string; phone: string }>;
  isActive: boolean;
}

const EMPTY_FORM = {
  name: "", description: "", category: "", region: "",
  latitude: "", longitude: "", images: "", activities: "",
  emergencyName: "", emergencyPhone: "",
};

export default function AdminDestinationsPage() {
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Destination | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [contacts, setContacts] = useState<Array<{ name: string; phone: string }>>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { void load(); }, []);

  async function load() {
    setLoading(true);
    try {
      const res = await api.get("/destinations");
      setDestinations(res.data.data as Destination[]);
    } catch { /* silent */ }
    finally { setLoading(false); }
  }

  function openNew() {
    setEditing(null); setForm(EMPTY_FORM); setContacts([]); setError(""); setShowModal(true);
  }

  function openEdit(d: Destination) {
    setEditing(d);
    setForm({
      name: d.name, description: d.description, category: d.category, region: d.region,
      latitude: String(d.latitude), longitude: String(d.longitude),
      images: d.images.join(", "), activities: d.activities.join(", "),
      emergencyName: "", emergencyPhone: "",
    });
    setContacts(d.emergencyContacts);
    setError(""); setShowModal(true);
  }

  function addContact() {
    if (!form.emergencyName || !form.emergencyPhone) return;
    setContacts((c) => [...c, { name: form.emergencyName, phone: form.emergencyPhone }]);
    setForm((f) => ({ ...f, emergencyName: "", emergencyPhone: "" }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setError("");
    try {
      const body = {
        name: form.name, description: form.description, category: form.category, region: form.region,
        latitude: parseFloat(form.latitude), longitude: parseFloat(form.longitude),
        images: form.images ? form.images.split(",").map((s) => s.trim()) : [],
        activities: form.activities ? form.activities.split(",").map((s) => s.trim()) : [],
        emergencyContacts: contacts,
      };
      if (editing) {
        await api.put(`/admin/destinations/${editing.id}`, body);
      } else {
        await api.post("/admin/destinations", body);
      }
      setShowModal(false);
      void load();
    } catch (err: unknown) {
      setError((err as { response?: { data?: { error?: { message?: string } } } })
        ?.response?.data?.error?.message ?? "Failed to save destination.");
    } finally { setSaving(false); }
  }

  async function handleDelete(id: string) {
    if (!confirm("Deactivate this destination?")) return;
    try {
      await api.delete(`/admin/destinations/${id}`);
      void load();
    } catch { alert("Could not delete destination."); }
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-red-300 border-t-red-600" />
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">🗺️ Destinations</h1>
        <button onClick={openNew}
          className="rounded-lg bg-red-600 px-5 py-2 font-semibold text-white hover:bg-red-700">
          + Add Destination
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="border-b bg-gray-50 text-left text-gray-500">
            <tr>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Category</th>
              <th className="px-4 py-3 font-medium">Region</th>
              <th className="px-4 py-3 font-medium">Active</th>
              <th className="px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {destinations.map((d) => (
              <tr key={d.id} className="border-b last:border-0 hover:bg-gray-50">
                <td className="px-4 py-3 font-medium text-gray-800">{d.name}</td>
                <td className="px-4 py-3 text-gray-500">{d.category}</td>
                <td className="px-4 py-3 text-gray-500">{d.region}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2 py-0.5 text-xs ${d.isActive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>
                    {d.isActive ? "Active" : "Inactive"}
                  </span>
                </td>
                <td className="px-4 py-3 flex gap-2">
                  <button onClick={() => openEdit(d)}
                    className="rounded border border-gray-200 px-2 py-1 text-xs text-gray-600 hover:bg-gray-100">Edit</button>
                  <button onClick={() => handleDelete(d.id)}
                    className="rounded border border-red-200 px-2 py-1 text-xs text-red-500 hover:bg-red-50">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4 pt-10">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="mb-5 text-lg font-bold text-gray-900">
              {editing ? "Edit Destination" : "New Destination"}
            </h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                {[
                  { label: "Name *", key: "name", req: true },
                  { label: "Category *", key: "category", req: true },
                  { label: "Region *", key: "region", req: true },
                  { label: "Latitude *", key: "latitude", req: true },
                  { label: "Longitude *", key: "longitude", req: true },
                ].map(({ label, key, req }) => (
                  <div key={key}>
                    <label className="mb-1 block text-sm font-medium text-gray-700">{label}</label>
                    <input required={req} value={form[key as keyof typeof form]}
                      onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-red-500 focus:outline-none" />
                  </div>
                ))}
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Description *</label>
                <textarea required rows={3} value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-red-500 focus:outline-none" />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">Image URLs (comma-sep)</label>
                  <input value={form.images} onChange={(e) => setForm((f) => ({ ...f, images: e.target.value }))}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">Activities (comma-sep)</label>
                  <input value={form.activities} onChange={(e) => setForm((f) => ({ ...f, activities: e.target.value }))}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none" />
                </div>
              </div>
              {/* Emergency contacts */}
              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">Emergency Contacts</label>
                <div className="mb-2 flex gap-2">
                  <input value={form.emergencyName} onChange={(e) => setForm((f) => ({ ...f, emergencyName: e.target.value }))}
                    placeholder="Name" className="flex-1 rounded border border-gray-300 px-3 py-1.5 text-sm focus:outline-none" />
                  <input value={form.emergencyPhone} onChange={(e) => setForm((f) => ({ ...f, emergencyPhone: e.target.value }))}
                    placeholder="Phone" className="flex-1 rounded border border-gray-300 px-3 py-1.5 text-sm focus:outline-none" />
                  <button type="button" onClick={addContact}
                    className="rounded bg-gray-100 px-3 py-1.5 text-sm hover:bg-gray-200">+ Add</button>
                </div>
                {contacts.map((c, i) => (
                  <span key={i} className="mr-2 inline-flex items-center gap-1 rounded-full bg-red-100 px-3 py-0.5 text-xs text-red-700">
                    {c.name}: {c.phone}
                    <button onClick={() => setContacts((d) => d.filter((_, j) => j !== i))} className="ml-1 hover:text-red-900">×</button>
                  </span>
                ))}
              </div>
              {error && <p className="rounded bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}
              <div className="flex gap-3 pt-2">
                <button type="submit" disabled={saving}
                  className="flex-1 rounded-lg bg-red-600 py-2.5 font-semibold text-white hover:bg-red-700 disabled:opacity-60">
                  {saving ? "Saving…" : editing ? "Update" : "Create"}
                </button>
                <button type="button" onClick={() => setShowModal(false)}
                  className="flex-1 rounded-lg border border-gray-300 py-2.5 text-gray-600 hover:bg-gray-50">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
