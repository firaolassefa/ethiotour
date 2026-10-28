"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import api from "@/lib/api";
import { setTokens } from "@/lib/auth";

type Step = 1 | 2;
type AccountType = "tourist" | "provider" | null;

export default function RegisterPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [accountType, setAccountType] = useState<AccountType>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Tourist fields
  const [touristForm, setTouristForm] = useState({
    name: "", email: "", password: "", age: "",
    preferredActivities: "", budgetMin: "", budgetMax: "",
    preferredDestinations: "",
  });

  // Provider fields
  const [providerForm, setProviderForm] = useState({
    email: "", password: "", businessName: "",
    businessType: "HOTEL" as "HOTEL" | "TOUR_OPERATOR" | "TRANSPORTATION",
    contactEmail: "", contactPhone: "", address: "",
  });

  function handleTypeSelect(type: AccountType) {
    setAccountType(type);
    setStep(2);
  }

  async function handleTouristSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setLoading(true);
    try {
      const res = await api.post("/auth/register/tourist", {
        name: touristForm.name,
        email: touristForm.email,
        password: touristForm.password,
        age: touristForm.age ? parseInt(touristForm.age) : undefined,
        preferredActivities: touristForm.preferredActivities
          ? touristForm.preferredActivities.split(",").map((s) => s.trim())
          : [],
        budgetMin: touristForm.budgetMin ? parseFloat(touristForm.budgetMin) : undefined,
        budgetMax: touristForm.budgetMax ? parseFloat(touristForm.budgetMax) : undefined,
        preferredDestinations: touristForm.preferredDestinations
          ? touristForm.preferredDestinations.split(",").map((s) => s.trim())
          : [],
      });
      const { accessToken, user } = res.data.data as { accessToken: string; user: { role: string } };
      setTokens(accessToken, user.role);
      router.push("/tourist/dashboard");
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { error?: { message?: string } } } })
          ?.response?.data?.error?.message ?? "Registration failed."
      );
    } finally { setLoading(false); }
  }

  async function handleProviderSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setLoading(true);
    try {
      const res = await api.post("/auth/register/provider", {
        email: providerForm.email,
        password: providerForm.password,
        businessName: providerForm.businessName,
        businessType: providerForm.businessType,
        contactEmail: providerForm.contactEmail,
        contactPhone: providerForm.contactPhone,
        address: providerForm.address || undefined,
      });
      const { accessToken, user } = res.data.data as { accessToken: string; user: { role: string } };
      setTokens(accessToken, user.role);
      router.push("/provider/dashboard");
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { error?: { message?: string } } } })
          ?.response?.data?.error?.message ?? "Registration failed."
      );
    } finally { setLoading(false); }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-primary-50 to-secondary-50 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white p-8 shadow-lg">
        <div className="mb-6 text-center">
          <h1 className="text-3xl font-bold text-gray-900">Create account</h1>
          <p className="mt-1 text-gray-500">Join EthioTour</p>
        </div>

        {/* Step 1 — pick account type */}
        {step === 1 && (
          <div className="space-y-4">
            <p className="text-center text-sm font-medium text-gray-600">
              I am a…
            </p>
            <button
              onClick={() => handleTypeSelect("tourist")}
              className="w-full rounded-xl border-2 border-primary-300 p-5 text-left transition hover:border-primary-500 hover:bg-primary-50"
            >
              <p className="font-bold text-gray-900">Tourist</p>
              <p className="mt-1 text-sm text-gray-500">
                I want to discover destinations, plan trips, and make bookings.
              </p>
            </button>
            <button
              onClick={() => handleTypeSelect("provider")}
              className="w-full rounded-xl border-2 border-secondary-300 p-5 text-left transition hover:border-secondary-500 hover:bg-secondary-50"
            >
              <p className="font-bold text-gray-900">Service Provider</p>
              <p className="mt-1 text-sm text-gray-500">
                I offer hotels, tours, or transportation to tourists.
              </p>
            </button>
            <p className="text-center text-sm text-gray-500">
              Already have an account?{" "}
              <Link href="/login" className="font-medium text-primary-600 hover:underline">
                Sign in
              </Link>
            </p>
          </div>
        )}

        {/* Step 2 — tourist form */}
        {step === 2 && accountType === "tourist" && (
          <form onSubmit={handleTouristSubmit} className="space-y-4">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="mb-2 text-sm text-gray-500 hover:text-gray-700"
            >
              ← Back
            </button>
            {[
              { label: "Full Name", key: "name", type: "text", required: true },
              { label: "Email", key: "email", type: "email", required: true },
              { label: "Password (min 8 chars)", key: "password", type: "password", required: true },
              { label: "Age", key: "age", type: "number", required: false },
              { label: "Budget Min (USD)", key: "budgetMin", type: "number", required: false },
              { label: "Budget Max (USD)", key: "budgetMax", type: "number", required: false },
              { label: "Preferred Activities (comma-separated)", key: "preferredActivities", type: "text", required: false },
              { label: "Preferred Destinations (comma-separated)", key: "preferredDestinations", type: "text", required: false },
            ].map(({ label, key, type, required }) => (
              <div key={key}>
                <label className="mb-1 block text-sm font-medium text-gray-700">{label}</label>
                <input
                  type={type}
                  required={required}
                  value={touristForm[key as keyof typeof touristForm]}
                  onChange={(e) => setTouristForm((f) => ({ ...f, [key]: e.target.value }))}
                  className="w-full rounded-lg border border-gray-300 px-4 py-2.5 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-200"
                />
              </div>
            ))}
            {error && <p className="rounded bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-primary-500 py-2.5 font-semibold text-white hover:bg-primary-600 disabled:opacity-60"
            >
              {loading ? "Creating…" : "Create Tourist Account"}
            </button>
          </form>
        )}

        {/* Step 2 — provider form */}
        {step === 2 && accountType === "provider" && (
          <form onSubmit={handleProviderSubmit} className="space-y-4">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="mb-2 text-sm text-gray-500 hover:text-gray-700"
            >
              ← Back
            </button>
            {[
              { label: "Email", key: "email", type: "email", required: true },
              { label: "Password (min 8 chars)", key: "password", type: "password", required: true },
              { label: "Business Name", key: "businessName", type: "text", required: true },
              { label: "Contact Email", key: "contactEmail", type: "email", required: true },
              { label: "Contact Phone", key: "contactPhone", type: "tel", required: true },
              { label: "Address", key: "address", type: "text", required: false },
            ].map(({ label, key, type, required }) => (
              <div key={key}>
                <label className="mb-1 block text-sm font-medium text-gray-700">{label}</label>
                <input
                  type={type}
                  required={required}
                  value={providerForm[key as keyof typeof providerForm]}
                  onChange={(e) => setProviderForm((f) => ({ ...f, [key]: e.target.value }))}
                  className="w-full rounded-lg border border-gray-300 px-4 py-2.5 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-200"
                />
              </div>
            ))}
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Business Type</label>
              <select
                value={providerForm.businessType}
                onChange={(e) =>
                  setProviderForm((f) => ({
                    ...f,
                    businessType: e.target.value as "HOTEL" | "TOUR_OPERATOR" | "TRANSPORTATION",
                  }))
                }
                className="w-full rounded-lg border border-gray-300 px-4 py-2.5 focus:border-primary-500 focus:outline-none"
              >
                <option value="HOTEL">Hotel</option>
                <option value="TOUR_OPERATOR">Tour Operator</option>
                <option value="TRANSPORTATION">Transportation</option>
              </select>
            </div>
            {error && <p className="rounded bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-secondary-500 py-2.5 font-semibold text-white hover:bg-secondary-600 disabled:opacity-60"
            >
              {loading ? "Creating…" : "Create Provider Account"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
