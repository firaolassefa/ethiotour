"use client";

import { useState, useEffect } from "react";
import api from "@/lib/api";
import { splitPrice } from "@/lib/price";

interface Listing {
  id: string;
  name: string;
  description: string;
  category: "ACCOMMODATION" | "TOUR_PACKAGE" | "TRANSPORTATION";
  price: number;
  status: string;
  destinationId?: string;
  amenities: string[];
  images: string[];
  availableDates: Array<{ date: string; capacity: number; booked: number }>;
  guideInfo?: { name: string; experience: string; languages: string[]; contact: string };
  rejectionReason?: string;
}

interface Destination { id: string; name: string; region: string; }

const EMPTY_FORM = {
  name: "", description: "", category: "ACCOMMODATION" as Listing["category"],
  price: "", destinationId: "", amenities: "", images: "",
  guideName: "", guideExperience: "", guideLanguages: "", guideContact: "",
  dateSlot: "", dateCapacity: "10",
};

export default function ProviderListingsPage() {
  const [listings, setListings] = useState<Listing[]>([]);
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Listing | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [dateSlots, setDateSlots] = useState<Array<{ date: string; capacity: number; booked: number }>>([]);

  useEffect(() => { void load(); }, []);

  async function load() {
    setLoading(true);
    try {
      const [listRes, destRes] = await Promise.all([
        api.get("/provider/listings"),
        api.get("/destinations"),
      ]);
      setListings(listRes.data.data as Listing[]);
      setDestinations((destRes.data.data as Destination[]).sort((a, b) => a.name.localeCompare(b.name)));
    } catch { /* silent */ }
    finally { setLoading(false); }
  }

  function openNew() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setDateSlots([
      // Pre-fill 30 days of availability
      ...Array.from({ length: 30 }, (_, i) => {
        const d = new Date(); d.setDate(d.getDate() + i + 1);
        return { date: d.toISOString().split("T")[0]!, capacity: 10, booked: 0 };
      }),
    ]);
    setError("");
    setShowModal(true);
  }

  function openEdit(l: Listing) {
    setEditing(l);
    setForm({
      ...EMPTY_FORM,
      name: l.name, description: l.description, category: l.category,
      price: String(l.price), destinationId: l.destinationId ?? "",
      amenities: l.amenities.join(", "), images: l.images.join(", "),
      guideName: l.guideInfo?.name ?? "",
      guideExperience: l.guideInfo?.experience ?? "",
      guideLanguages: l.guideInfo?.languages.join(", ") ?? "",
      guideContact: l.guideInfo?.contact ?? "",
    });
    setDateSlots(l.availableDates);
    setError("");
    setShowModal(true);
  }

  function addSlot() {
    if (!form.dateSlot) return;
    setDateSlots((s) => [...s, { date: form.dateSlot, capacity: parseInt(form.dateCapacity) || 10, booked: 0 }]);
    setForm((f) => ({ ...f, dateSlot: "", dateCapacity: "10" }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const body: Record<string, unknown> = {
        name: form.name, description: form.description, category: form.category,
        price: parseFloat(form.price),
        destinationId: form.destinationId || undefined,
        amenities: form.amenities ? form.amenities.split(",").map((s) => s.trim()).filter(Boolean) : [],
        images: form.images ? form.images.split(",").map((s) => s.trim()).filter(Boolean) : [],
        availableDates: dateSlots,
      };
      if (form.category === "TOUR_PACKAGE") {
        body.guideInfo = {
          name: form.guideName, experience: form.guideExperience,
          languages: form.guideLanguages ? form.guideLanguages.split(",").map((s) => s.trim()) : [],
          contact: form.guideContact,
        };
      }
      if (editing) {
        await api.put(`/provider/listings/${editing.id}`, body);
      } else {
        await api.post("/provider/listings", body);
      }
      setShowModal(false);
      void load();
    } catch (err: unknown) {
      setError((err as { response?: { data?: { error?: { message?: string } } } })
        ?.response?.data?.error?.message ?? "Could not save listing.");
    } finally {
      setSaving(false);
    }
  }

  const STATUS_COLORS: Record<string, string> = {
    ACTIVE: "bg-green-100 text-green-700",
    PENDING: "bg-yellow-100 text-yellow-700",
    REJECTED: "bg-red-100 text-red-700",
  };

  const destName = (id?: string) => destinations.find((d) => d.id === id)?.name ?? "—";

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">📋 My Listings</h1>
          <p className="mt-1 text-sm text-gray-500">Create hotels, tour packages, and transport services. Admin must approve before they go live.</p>
        </div>
        <button onClick={openNew} className="rounded-lg bg-secondary-500 px-5 py-2 font-semibold text-white hover:bg-secondary-600">
          + New Listing
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><div className="h-8 w-8 animate-spin rounded-full border-4 border-secondary-300 border-t-secondary-600" /></div>
      ) : listings.length === 0 ? (
        <div className="rounded-2xl bg-white p-12 text-center shadow-sm">
          <div className="text-5xl mb-3">🏨</div>
          <p className="text-gray-500 font-medium">No listings yet.</p>
          <p className="text-sm text-gray-400 mt-1">Create your first hotel, tour package, or transport service.</p>
          <button onClick={openNew} className="mt-4 rounded-lg bg-secondary-500 px-5 py-2 text-sm font-semibold text-white hover:bg-secondary-600">
            + Create First Listing
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead className="border-b bg-gray-50 text-left text-gray-500">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Destination</th>
                <th className="px-4 py-3 font-medium">Price</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {listings.map((l) => (
                <tr key={l.id} className="border-b last:border-0 hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-800">{l.name}</td>
                  <td className="px-4 py-3 text-gray-500">{l.category.replace("_", " ")}</td>
                  <td className="px-4 py-3 text-gray-500">{destName(l.destinationId)}</td>
                  <td className="px-4 py-3">
                    <span className="font-medium">{splitPrice(l.price).usd}</span>
                    <span className="block text-xs text-gray-400">{splitPrice(l.price).etb}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_COLORS[l.status] ?? ""}`}>{l.status}</span>
                    {l.status === "PENDING" && <p className="text-xs text-gray-400 mt-0.5">Awaiting admin approval</p>}
                    {l.rejectionReason && <p className="mt-0.5 text-xs text-red-400">{l.rejectionReason}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <button onClick={() => openEdit(l)} className="rounded border border-gray-200 px-3 py-1 text-xs text-gray-600 hover:bg-gray-100">Edit</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4 pt-10">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="mb-5 text-lg font-bold text-gray-900">{editing ? "Edit Listing" : "New Listing"}</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">Name *</label>
                  <input required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="e.g. Sheraton Addis, Lalibela City Tour"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-secondary-500 focus:outline-none" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">Category *</label>
                  <select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value as Listing["category"] }))}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-secondary-500 focus:outline-none">
                    <option value="ACCOMMODATION">🏨 Accommodation (Hotel)</option>
                    <option value="TOUR_PACKAGE">🎒 Tour Package</option>
                    <option value="TRANSPORTATION">🚌 Transportation</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">Price (USD) *</label>
                  <input required type="number" min="0" value={form.price} onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                    placeholder="Per night / per person"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-secondary-500 focus:outline-none" />
                  {form.price && <p className="mt-0.5 text-xs text-gray-400">≈ {(parseFloat(form.price) * 57).toLocaleString()} ETB</p>}
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">Destination *</label>
                  <select value={form.destinationId} onChange={(e) => setForm((f) => ({ ...f, destinationId: e.target.value }))}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-secondary-500 focus:outline-none">
                    <option value="">— Select destination —</option>
                    {destinations.map((d) => (
                      <option key={d.id} value={d.id}>{d.name} ({d.region})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Description *</label>
                <textarea required rows={3} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="Describe your hotel, tour, or service in detail…"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-secondary-500 focus:outline-none" />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">Amenities (comma-separated)</label>
                  <input value={form.amenities} onChange={(e) => setForm((f) => ({ ...f, amenities: e.target.value }))}
                    placeholder="WiFi, Breakfast, Pool, Airport Shuttle"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-secondary-500 focus:outline-none" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">Image URLs (comma-separated)</label>
                  <input value={form.images} onChange={(e) => setForm((f) => ({ ...f, images: e.target.value }))}
                    placeholder="https://example.com/hotel.jpg"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-secondary-500 focus:outline-none" />
                </div>
              </div>

              {form.category === "TOUR_PACKAGE" && (
                <div className="rounded-lg border border-secondary-200 bg-secondary-50 p-4">
                  <p className="mb-3 text-sm font-semibold text-secondary-700">🧭 Guide Information (required for tours)</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {[
                      { label: "Guide Name", key: "guideName", placeholder: "Full name" },
                      { label: "Experience", key: "guideExperience", placeholder: "e.g. 8 years" },
                      { label: "Languages", key: "guideLanguages", placeholder: "English, Amharic" },
                      { label: "Contact", key: "guideContact", placeholder: "+251-..." },
                    ].map(({ label, key, placeholder }) => (
                      <div key={key}>
                        <label className="mb-1 block text-xs font-medium text-gray-600">{label}</label>
                        <input value={form[key as keyof typeof form] as string} placeholder={placeholder}
                          onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                          className="w-full rounded border border-gray-300 px-3 py-1.5 text-sm focus:border-secondary-500 focus:outline-none" />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Availability */}
              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Available Dates <span className="text-xs text-gray-400">({dateSlots.length} slots)</span>
                </label>
                <div className="mb-2 flex gap-2">
                  <input type="date" value={form.dateSlot} onChange={(e) => setForm((f) => ({ ...f, dateSlot: e.target.value }))}
                    className="rounded border border-gray-300 px-3 py-1.5 text-sm focus:outline-none" />
                  <input type="number" min="1" value={form.dateCapacity} onChange={(e) => setForm((f) => ({ ...f, dateCapacity: e.target.value }))}
                    placeholder="Capacity" className="w-24 rounded border border-gray-300 px-3 py-1.5 text-sm focus:outline-none" />
                  <button type="button" onClick={addSlot} className="rounded bg-gray-100 px-3 py-1.5 text-sm hover:bg-gray-200">+ Add</button>
                  <button type="button" onClick={() => setDateSlots([])} className="rounded bg-red-50 px-3 py-1.5 text-xs text-red-500 hover:bg-red-100">Clear all</button>
                </div>
                {dateSlots.length > 0 && (
                  <div className="flex max-h-24 flex-wrap gap-1 overflow-y-auto">
                    {dateSlots.slice(0, 20).map((s, i) => (
                      <span key={i} className="flex items-center gap-1 rounded-full bg-secondary-100 px-2 py-0.5 text-xs text-secondary-700">
                        {s.date}·{s.capacity}
                        <button onClick={() => setDateSlots((d) => d.filter((_, j) => j !== i))} className="ml-0.5 hover:text-red-500">×</button>
                      </span>
                    ))}
                    {dateSlots.length > 20 && <span className="text-xs text-gray-400">+{dateSlots.length - 20} more</span>}
                  </div>
                )}
              </div>

              {error && <p className="rounded bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}

              <div className="flex gap-3 pt-2">
                <button type="submit" disabled={saving}
                  className="flex-1 rounded-lg bg-secondary-500 py-2.5 font-semibold text-white hover:bg-secondary-600 disabled:opacity-60">
                  {saving ? "Saving…" : editing ? "Update Listing" : "Submit for Approval"}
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

interface Listing {
  id: string;
  name: string;
  description: string;
  category: "ACCOMMODATION" | "TOUR_PACKAGE" | "TRANSPORTATION";
  price: number;
  status: string;
  destinationId?: string;
  amenities: string[];
  images: string[];
  availableDates: Array<{ date: string; capacity: number; booked: number }>;
  guideInfo?: { name: string; experience: string; languages: string[]; contact: string };
  rejectionReason?: string;
}

const EMPTY_FORM = {
  name: "", description: "", category: "ACCOMMODATION" as Listing["category"],
  price: "", destinationId: "", amenities: "", images: "",
  guideName: "", guideExperience: "", guideLanguages: "", guideContact: "",
  dateSlot: "", dateCapacity: "10",
};

export default function ProviderListingsPage() {
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Listing | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [dateSlots, setDateSlots] = useState<Array<{ date: string; capacity: number; booked: number }>>([]);

  useEffect(() => { void load(); }, []);

  async function load() {
    setLoading(true);
    try {
      const res = await api.get("/provider/listings");
      setListings(res.data.data as Listing[]);
    } catch { /* silent */ }
    finally { setLoading(false); }
  }

  function openNew() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setDateSlots([]);
    setError("");
    setShowModal(true);
  }

  function openEdit(l: Listing) {
    setEditing(l);
    setForm({
      ...EMPTY_FORM,
      name: l.name, description: l.description, category: l.category,
      price: String(l.price), destinationId: l.destinationId ?? "",
      amenities: l.amenities.join(", "), images: l.images.join(", "),
      guideName: l.guideInfo?.name ?? "",
      guideExperience: l.guideInfo?.experience ?? "",
      guideLanguages: l.guideInfo?.languages.join(", ") ?? "",
      guideContact: l.guideInfo?.contact ?? "",
    });
    setDateSlots(l.availableDates);
    setError("");
    setShowModal(true);
  }

  function addSlot() {
    if (!form.dateSlot) return;
    setDateSlots((s) => [...s, { date: form.dateSlot, capacity: parseInt(form.dateCapacity) || 10, booked: 0 }]);
    setForm((f) => ({ ...f, dateSlot: "", dateCapacity: "10" }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const body: Record<string, unknown> = {
        name: form.name, description: form.description, category: form.category,
        price: parseFloat(form.price),
        destinationId: form.destinationId || undefined,
        amenities: form.amenities ? form.amenities.split(",").map((s) => s.trim()) : [],
        images: form.images ? form.images.split(",").map((s) => s.trim()) : [],
        availableDates: dateSlots,
      };
      if (form.category === "TOUR_PACKAGE") {
        body.guideInfo = {
          name: form.guideName, experience: form.guideExperience,
          languages: form.guideLanguages ? form.guideLanguages.split(",").map((s) => s.trim()) : [],
          contact: form.guideContact,
        };
      }
      if (editing) {
        await api.put(`/provider/listings/${editing.id}`, body);
      } else {
        await api.post("/provider/listings", body);
      }
      setShowModal(false);
      void load();
    } catch (err: unknown) {
      setError((err as { response?: { data?: { error?: { message?: string } } } })
        ?.response?.data?.error?.message ?? "Could not save listing.");
    } finally {
      setSaving(false);
    }
  }

  const STATUS_COLORS: Record<string, string> = {
    ACTIVE: "bg-green-100 text-green-700",
    PENDING: "bg-yellow-100 text-yellow-700",
    REJECTED: "bg-red-100 text-red-700",
  };

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">📋 My Listings</h1>
        <button
          onClick={openNew}
          className="rounded-lg bg-secondary-500 px-5 py-2 font-semibold text-white hover:bg-secondary-600"
        >
          + New Listing
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-secondary-300 border-t-secondary-600" />
        </div>
      ) : listings.length === 0 ? (
        <p className="py-12 text-center text-gray-400">No listings yet. Create your first listing to get started.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead className="border-b bg-gray-50 text-left text-gray-500">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Price</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {listings.map((l) => (
                <tr key={l.id} className="border-b last:border-0 hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-800">{l.name}</td>
                  <td className="px-4 py-3 text-gray-500">{l.category.replace("_", " ")}</td>
                  <td className="px-4 py-3">${l.price}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_COLORS[l.status] ?? ""}`}>
                      {l.status}
                    </span>
                    {l.rejectionReason && (
                      <p className="mt-0.5 text-xs text-red-400">{l.rejectionReason}</p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => openEdit(l)}
                      className="rounded border border-gray-200 px-3 py-1 text-xs text-gray-600 hover:bg-gray-100"
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4 pt-10">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="mb-5 text-lg font-bold text-gray-900">
              {editing ? "Edit Listing" : "New Listing"}
            </h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">Name *</label>
                  <input required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-secondary-500 focus:outline-none" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">Category *</label>
                  <select value={form.category}
                    onChange={(e) => setForm((f) => ({ ...f, category: e.target.value as Listing["category"] }))}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-secondary-500 focus:outline-none">
                    <option value="ACCOMMODATION">Accommodation</option>
                    <option value="TOUR_PACKAGE">Tour Package</option>
                    <option value="TRANSPORTATION">Transportation</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">Price (USD) *</label>
                  <input required type="number" min="0" value={form.price}
                    onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-secondary-500 focus:outline-none" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">Destination ID</label>
                  <input value={form.destinationId} onChange={(e) => setForm((f) => ({ ...f, destinationId: e.target.value }))}
                    placeholder="Optional"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-secondary-500 focus:outline-none" />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Description *</label>
                <textarea required rows={3} value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-secondary-500 focus:outline-none" />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">Amenities (comma-separated)</label>
                  <input value={form.amenities} onChange={(e) => setForm((f) => ({ ...f, amenities: e.target.value }))}
                    placeholder="WiFi, Breakfast, Pool"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-secondary-500 focus:outline-none" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">Image URLs (comma-separated)</label>
                  <input value={form.images} onChange={(e) => setForm((f) => ({ ...f, images: e.target.value }))}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-secondary-500 focus:outline-none" />
                </div>
              </div>

              {/* Tour guide info */}
              {form.category === "TOUR_PACKAGE" && (
                <div className="rounded-lg border border-secondary-200 bg-secondary-50 p-4">
                  <p className="mb-3 text-sm font-semibold text-secondary-700">Guide Information (required for tours)</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {[
                      { label: "Guide Name", key: "guideName" },
                      { label: "Experience", key: "guideExperience" },
                      { label: "Languages", key: "guideLanguages" },
                      { label: "Contact", key: "guideContact" },
                    ].map(({ label, key }) => (
                      <div key={key}>
                        <label className="mb-1 block text-xs font-medium text-gray-600">{label}</label>
                        <input value={form[key as keyof typeof form]}
                          onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                          className="w-full rounded border border-gray-300 px-3 py-1.5 text-sm focus:border-secondary-500 focus:outline-none" />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Availability slots */}
              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">Available Dates</label>
                <div className="mb-2 flex gap-2">
                  <input type="date" value={form.dateSlot}
                    onChange={(e) => setForm((f) => ({ ...f, dateSlot: e.target.value }))}
                    className="rounded border border-gray-300 px-3 py-1.5 text-sm focus:outline-none" />
                  <input type="number" min="1" value={form.dateCapacity}
                    onChange={(e) => setForm((f) => ({ ...f, dateCapacity: e.target.value }))}
                    placeholder="Capacity"
                    className="w-24 rounded border border-gray-300 px-3 py-1.5 text-sm focus:outline-none" />
                  <button type="button" onClick={addSlot}
                    className="rounded bg-gray-100 px-3 py-1.5 text-sm hover:bg-gray-200">
                    + Add
                  </button>
                </div>
                {dateSlots.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {dateSlots.map((s, i) => (
                      <span key={i} className="flex items-center gap-1 rounded-full bg-secondary-100 px-3 py-0.5 text-xs text-secondary-700">
                        {s.date} · cap: {s.capacity}
                        <button onClick={() => setDateSlots((d) => d.filter((_, j) => j !== i))}
                          className="ml-1 text-secondary-500 hover:text-red-500">×</button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {error && <p className="rounded bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}

              <div className="flex gap-3 pt-2">
                <button type="submit" disabled={saving}
                  className="flex-1 rounded-lg bg-secondary-500 py-2.5 font-semibold text-white hover:bg-secondary-600 disabled:opacity-60">
                  {saving ? "Saving…" : editing ? "Update Listing" : "Create Listing"}
                </button>
                <button type="button" onClick={() => setShowModal(false)}
                  className="flex-1 rounded-lg border border-gray-300 py-2.5 text-gray-600 hover:bg-gray-50">
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
