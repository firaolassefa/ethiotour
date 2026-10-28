"use client";
import { useState, useEffect } from "react";
import api from "@/lib/api";

interface Guide {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  languages: string[];
  experience: string;
  specialties: string[];
  bio?: string;
  isAvailable: boolean;
}

const EMPTY = { name: "", email: "", phone: "", languages: "", experience: "", specialties: "", bio: "", isAvailable: true };

export default function GuidesPage() {
  const [guides, setGuides] = useState<Guide[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Guide | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { void load(); }, []);

  async function load() {
    setLoading(true);
    try {
      const res = await api.get("/provider/guides");
      setGuides(res.data.data as Guide[]);
    } catch { /* silent */ } finally { setLoading(false); }
  }

  function openNew() { setEditing(null); setForm(EMPTY); setError(""); setShowModal(true); }
  function openEdit(g: Guide) {
    setEditing(g);
    setForm({ name: g.name, email: g.email ?? "", phone: g.phone ?? "", languages: g.languages.join(", "), experience: g.experience, specialties: g.specialties.join(", "), bio: g.bio ?? "", isAvailable: g.isAvailable });
    setError(""); setShowModal(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault(); setSaving(true); setError("");
    try {
      const body = { ...form, languages: form.languages.split(",").map(s => s.trim()).filter(Boolean), specialties: form.specialties.split(",").map(s => s.trim()).filter(Boolean) };
      if (editing) await api.put(`/provider/guides/${editing.id}`, body);
      else await api.post("/provider/guides", body);
      setShowModal(false); void load();
    } catch (err: unknown) {
      setError((err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message ?? "Failed to save guide.");
    } finally { setSaving(false); }
  }

  async function handleDelete(id: string) {
    if (!confirm("Remove this guide?")) return;
    try { await api.delete(`/provider/guides/${id}`); void load(); } catch { alert("Could not remove guide."); }
  }

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">🧭 Tour Guides</h1>
        <button onClick={openNew} className="rounded-lg bg-secondary-500 px-5 py-2 font-semibold text-white hover:bg-secondary-600">+ Add Guide</button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><div className="h-8 w-8 animate-spin rounded-full border-4 border-secondary-300 border-t-secondary-600" /></div>
      ) : guides.length === 0 ? (
        <p className="py-12 text-center text-gray-400">No guides yet. Add your first tour guide.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {guides.map(g => (
            <div key={g.id} className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
              <div className="mb-2 flex items-start justify-between">
                <div>
                  <h2 className="font-semibold text-gray-800">{g.name}</h2>
                  <p className="text-sm text-gray-500">{g.experience}</p>
                </div>
                <span className={`rounded-full px-2 py-0.5 text-xs ${g.isAvailable ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>
                  {g.isAvailable ? "Available" : "Unavailable"}
                </span>
              </div>
              <div className="mb-2 flex flex-wrap gap-1">
                {g.languages.map(l => <span key={l} className="rounded-full bg-secondary-100 px-2 py-0.5 text-xs text-secondary-700">{l}</span>)}
              </div>
              {g.specialties.length > 0 && <p className="mb-2 text-xs text-gray-400">Specialties: {g.specialties.join(", ")}</p>}
              {g.email && <p className="text-xs text-gray-500">✉ {g.email}</p>}
              {g.phone && <p className="text-xs text-gray-500">📞 {g.phone}</p>}
              <div className="mt-3 flex gap-2">
                <button onClick={() => openEdit(g)} className="flex-1 rounded border border-gray-200 py-1 text-xs text-gray-600 hover:bg-gray-50">Edit</button>
                <button onClick={() => handleDelete(g.id)} className="flex-1 rounded border border-red-200 py-1 text-xs text-red-500 hover:bg-red-50">Remove</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="mb-4 text-lg font-bold">{editing ? "Edit Guide" : "Add Guide"}</h2>
            <form onSubmit={handleSubmit} className="space-y-3">
              {[
                { label: "Full Name *", key: "name", req: true },
                { label: "Email", key: "email", req: false },
                { label: "Phone", key: "phone", req: false },
                { label: "Languages (comma-separated) *", key: "languages", req: true },
                { label: "Experience *", key: "experience", req: true },
                { label: "Specialties (comma-separated)", key: "specialties", req: false },
              ].map(({ label, key, req }) => (
                <div key={key}>
                  <label className="mb-1 block text-sm font-medium text-gray-700">{label}</label>
                  <input required={req} value={form[key as keyof typeof form] as string}
                    onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-secondary-500 focus:outline-none" />
                </div>
              ))}
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Bio</label>
                <textarea rows={2} value={form.bio} onChange={e => setForm(f => ({ ...f, bio: e.target.value }))}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-secondary-500 focus:outline-none" />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.isAvailable} onChange={e => setForm(f => ({ ...f, isAvailable: e.target.checked }))} />
                Available for tours
              </label>
              {error && <p className="rounded bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}
              <div className="flex gap-3 pt-2">
                <button type="submit" disabled={saving} className="flex-1 rounded-lg bg-secondary-500 py-2.5 font-semibold text-white hover:bg-secondary-600 disabled:opacity-60">
                  {saving ? "Saving…" : editing ? "Update" : "Add Guide"}
                </button>
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 rounded-lg border border-gray-300 py-2.5 text-gray-600 hover:bg-gray-50">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
