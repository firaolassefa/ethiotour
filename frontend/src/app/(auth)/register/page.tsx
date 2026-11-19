"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import api from "@/lib/api";
import { etbToUsd } from "@/lib/price";
import { ToastNotice } from "@/components/ui/ToastNotice";

type AccountType = "tourist" | "provider" | null;

const ACTIVITIES = [
  "History & Culture",
  "Hiking & Trekking",
  "Photography",
  "Wildlife & Safari",
  "Food & Cuisine",
  "Adventure Sports",
  "Religious Sites",
  "Tribal Villages",
  "Archaeology",
];

const DESTINATIONS = [
  "Addis Ababa",
  "Lalibela",
  "Axum",
  "Simien Mountains",
  "Danakil Depression",
  "Omo Valley",
  "Gondar",
  "Harar",
];

export default function RegisterPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [accountType, setAccountType] = useState<AccountType>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Tourist fields
  const [tf, setTf] = useState({
    name: "",
    email: "",
    password: "",
    age: "",
    budgetMin: "",
    budgetMax: "",
  });
  const [selectedActivities, setSelectedActivities] = useState<string[]>([]);
  const [selectedDests, setSelectedDests] = useState<string[]>([]);

  // Provider fields
  const [pf, setPf] = useState({
    email: "",
    password: "",
    businessName: "",
    businessType: "HOTEL" as "HOTEL" | "TOUR_OPERATOR" | "TRANSPORTATION",
    contactEmail: "",
    contactPhone: "",
    address: "",
  });

  function toggleActivity(a: string) {
    setSelectedActivities((prev) =>
      prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a],
    );
  }

  function toggleDest(d: string) {
    setSelectedDests((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d],
    );
  }

  async function handleTouristSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await api.post("/auth/register/tourist", {
        name: tf.name,
        email: tf.email,
        password: tf.password,
        age: tf.age ? parseInt(tf.age) : undefined,
        budgetMin: tf.budgetMin
          ? etbToUsd(parseFloat(tf.budgetMin))
          : undefined,
        budgetMax: tf.budgetMax
          ? etbToUsd(parseFloat(tf.budgetMax))
          : undefined,
        preferredActivities: selectedActivities,
        preferredDestinations: selectedDests,
      });
      router.push("/login?registered=1");
    } catch (err: unknown) {
      const apiError = (
        err as {
          response?: {
            data?: {
              error?: { message?: string; details?: Record<string, string[]> };
            };
          };
        }
      )?.response?.data?.error;
      setError(
        apiError?.details?.password?.[0] ??
          apiError?.details?.email?.[0] ??
          apiError?.message ??
          "Registration failed. Please check your details and try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleProviderSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await api.post("/auth/register/provider", {
        email: pf.email,
        password: pf.password,
        businessName: pf.businessName,
        businessType: pf.businessType,
        contactEmail: pf.contactEmail,
        contactPhone: pf.contactPhone,
        address: pf.address || undefined,
      });
      router.push("/login?registered=1");
    } catch (err: unknown) {
      const apiError = (
        err as {
          response?: {
            data?: {
              error?: { message?: string; details?: Record<string, string[]> };
            };
          };
        }
      )?.response?.data?.error;
      setError(
        apiError?.details?.password?.[0] ??
          apiError?.details?.email?.[0] ??
          apiError?.message ??
          "Registration failed. Please check your details and try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page min-h-screen flex">
      {/* ── Left panel (decorative) ─────────────────────────── */}
      <div className="auth-page__visual auth-page__visual--lalibela hidden lg:flex lg:w-1/2 relative overflow-hidden">
        <img
          src="/images/destinations/lalibela.jpg"
          alt="Ethiopia"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-gray-950/80 via-gray-950/50 to-primary-900/60" />
        <div className="relative z-10 flex flex-col justify-between p-8">
          {/* Logo */}
          <div className="flex items-center gap-2">
            <span className="text-xl">🦁</span>
            <span className="text-xl font-bold text-white">
              Ethio<span className="text-primary-400">Tour</span>
            </span>
          </div>

          {/* Quote */}
          <div>
            <blockquote className="text-xl font-light leading-relaxed text-white/90">
              "Ethiopia is not just a destination — it's an experience that
              stays with you forever."
            </blockquote>
            <p className="mt-2 text-white/50 text-xs">— The EthioTour Team</p>

            {/* Stats */}
            <div className="mt-6 grid grid-cols-3 gap-4">
              {[
                { v: "6+", l: "Destinations" },
                { v: "3K+", l: "Years History" },
                { v: "100%", l: "Local Guides" },
              ].map(({ v, l }) => (
                <div key={l}>
                  <p className="text-xl font-bold text-primary-400">{v}</p>
                  <p className="text-xs text-white/50">{l}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── Right panel (form) ──────────────────────────────── */}
      <div className="auth-page__panel flex flex-1 flex-col items-center justify-center overflow-y-auto px-4 py-8 sm:px-6 sm:py-10">
        <div className="w-full max-w-md">
          <ToastNotice message={error} onClose={() => setError("")} />
          <Link href="/" className="auth-back">
            ← Back to Explore
          </Link>

          {/* Mobile logo */}
          <div className="mb-6 flex items-center gap-2 lg:hidden">
            <span className="text-xl">🦁</span>
            <span className="text-xl font-bold text-white">
              Ethio<span className="text-primary-400">Tour</span>
            </span>
          </div>

          {/* ── STEP 1: Choose account type ─────────────────── */}
          {step === 1 && (
            <div>
              <h1 className="text-3xl font-extrabold text-white">
                Join EthioTour
              </h1>
              <p className="mt-2 text-gray-400">
                Create your free account in under 2 minutes.
              </p>

              <div className="mt-8 space-y-4">
                {/* Tourist card */}
                <button
                  onClick={() => {
                    setAccountType("tourist");
                    setStep(2);
                  }}
                  className="group w-full rounded-2xl border border-white/10 bg-white/5 p-5 text-left transition hover:border-primary-500/60 hover:bg-primary-500/10"
                >
                  <div className="flex items-start gap-4">
                    <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl bg-primary-500/20 text-2xl group-hover:bg-primary-500/30">
                      ✈️
                    </div>
                    <div>
                      <p className="font-bold text-white text-lg">
                        I'm a Traveler
                      </p>
                      <p className="mt-1 text-sm text-gray-400">
                        Discover destinations, book hotels, choose guides, and
                        plan your perfect Ethiopian journey.
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {[
                          "Book Hotels",
                          "Find Guides",
                          "AI Planner",
                          "Translator",
                        ].map((t) => (
                          <span
                            key={t}
                            className="rounded-full bg-primary-500/15 px-2 py-0.5 text-xs text-primary-300"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </button>

                {/* Provider card */}
                <button
                  onClick={() => {
                    setAccountType("provider");
                    setStep(2);
                  }}
                  className="group w-full rounded-2xl border border-white/10 bg-white/5 p-5 text-left transition hover:border-secondary-500/60 hover:bg-secondary-500/10"
                >
                  <div className="flex items-start gap-4">
                    <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl bg-secondary-500/20 text-2xl group-hover:bg-secondary-500/30">
                      🏨
                    </div>
                    <div>
                      <p className="font-bold text-white text-lg">
                        I'm a Service Provider
                      </p>
                      <p className="mt-1 text-sm text-gray-400">
                        List your hotel, tour packages, or transport. Reach
                        thousands of international visitors.
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {[
                          "Hotels",
                          "Tour Packages",
                          "Transport",
                          "Manage Bookings",
                        ].map((t) => (
                          <span
                            key={t}
                            className="rounded-full bg-secondary-500/15 px-2 py-0.5 text-xs text-secondary-300"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </button>
              </div>

              <p className="mt-6 text-center text-sm text-gray-500">
                Already have an account?{" "}
                <Link
                  href="/login"
                  className="font-semibold text-primary-400 hover:underline"
                >
                  Sign in
                </Link>
              </p>
            </div>
          )}

          {/* ── STEP 2A: Tourist form ────────────────────────── */}
          {step === 2 && accountType === "tourist" && (
            <form onSubmit={handleTouristSubmit}>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="mb-6 flex items-center gap-1 text-sm text-gray-400 hover:text-white transition"
              >
                ← Back
              </button>

              <h1 className="text-3xl font-extrabold text-white">
                Create your account
              </h1>
              <p className="mt-1 text-gray-400 text-sm">
                Your Ethiopian adventure starts here.
              </p>

              {/* Basic info */}
              <div className="mt-6 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2">
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-400">
                      Full Name *
                    </label>
                    <input
                      required
                      type="text"
                      value={tf.name}
                      onChange={(e) =>
                        setTf((f) => ({ ...f, name: e.target.value }))
                      }
                      placeholder="James Wilson"
                      className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder-gray-500 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-400">
                      Email Address *
                    </label>
                    <input
                      required
                      type="email"
                      value={tf.email}
                      onChange={(e) =>
                        setTf((f) => ({ ...f, email: e.target.value }))
                      }
                      placeholder="james@example.com"
                      className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder-gray-500 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-400">
                      Password *
                    </label>
                    <input
                      required
                      type="password"
                      value={tf.password}
                      minLength={12}
                      maxLength={128}
                      pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z0-9]).{12,}"
                      title="Use at least 12 characters with uppercase, lowercase, a number, and a symbol."
                      onChange={(e) =>
                        setTf((f) => ({ ...f, password: e.target.value }))
                      }
                      placeholder="12+ chars, uppercase, lowercase, number & symbol"
                      className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder-gray-500 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-400">
                      Age
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={120}
                      value={tf.age}
                      onChange={(e) =>
                        setTf((f) => ({ ...f, age: e.target.value }))
                      }
                      placeholder="34"
                      className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder-gray-500 focus:border-primary-500 focus:outline-none"
                    />
                  </div>
                  <div />
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-400">
                      Minimum travel budget · ETB
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min={0}
                        value={tf.budgetMin}
                        onChange={(e) =>
                          setTf((f) => ({ ...f, budgetMin: e.target.value }))
                        }
                        placeholder="80,000"
                        className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-sm text-white placeholder-gray-500 focus:border-primary-500 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-400">
                      Maximum travel budget · ETB
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min={0}
                        value={tf.budgetMax}
                        onChange={(e) =>
                          setTf((f) => ({ ...f, budgetMax: e.target.value }))
                        }
                        placeholder="480,000"
                        className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-sm text-white placeholder-gray-500 focus:border-primary-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Activities */}
              <div className="mt-5">
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-gray-400">
                  Interests{" "}
                  <span className="normal-case text-gray-600">
                    (select all that apply)
                  </span>
                </label>
                <div className="flex flex-wrap gap-2">
                  {ACTIVITIES.map((a) => (
                    <button
                      key={a}
                      type="button"
                      onClick={() => toggleActivity(a)}
                      className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                        selectedActivities.includes(a)
                          ? "bg-primary-500 text-white shadow-lg shadow-primary-500/25"
                          : "border border-white/10 bg-white/5 text-gray-400 hover:border-primary-500/40 hover:text-white"
                      }`}
                    >
                      {selectedActivities.includes(a) ? "✓ " : ""}
                      {a}
                    </button>
                  ))}
                </div>
              </div>

              {/* Destinations */}
              <div className="mt-5">
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-gray-400">
                  Dream Destinations{" "}
                  <span className="normal-case text-gray-600">
                    (pick your favorites)
                  </span>
                </label>
                <div className="flex flex-wrap gap-2">
                  {DESTINATIONS.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => toggleDest(d)}
                      className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                        selectedDests.includes(d)
                          ? "bg-secondary-500 text-white shadow-lg shadow-secondary-500/25"
                          : "border border-white/10 bg-white/5 text-gray-400 hover:border-secondary-500/40 hover:text-white"
                      }`}
                    >
                      {selectedDests.includes(d) ? "✓ " : ""}
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="mt-6 w-full rounded-xl bg-primary-500 py-3.5 font-bold text-white shadow-lg shadow-primary-500/25 transition hover:bg-primary-400 disabled:opacity-50"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    Creating account…
                  </span>
                ) : (
                  "Start Exploring Ethiopia →"
                )}
              </button>

              <p className="mt-4 text-center text-xs text-gray-500">
                By registering you agree to our Terms of Service.{" "}
                <Link
                  href="/login"
                  className="text-primary-400 hover:underline"
                >
                  Already have an account?
                </Link>
              </p>
            </form>
          )}

          {/* ── STEP 2B: Provider form ───────────────────────── */}
          {step === 2 && accountType === "provider" && (
            <form onSubmit={handleProviderSubmit}>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="mb-6 flex items-center gap-1 text-sm text-gray-400 hover:text-white transition"
              >
                ← Back
              </button>

              <h1 className="text-3xl font-extrabold text-white">
                List your business
              </h1>
              <p className="mt-1 text-sm text-gray-400">
                Connect with international and local travelers.
              </p>

              {/* Business type selector */}
              <div className="mt-6 grid grid-cols-3 gap-3">
                {[
                  { v: "HOTEL", icon: "🏨", label: "Hotel" },
                  { v: "TOUR_OPERATOR", icon: "🎒", label: "Tour Operator" },
                  { v: "TRANSPORTATION", icon: "🚌", label: "Transport" },
                ].map(({ v, icon, label }) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() =>
                      setPf((f) => ({
                        ...f,
                        businessType: v as typeof pf.businessType,
                      }))
                    }
                    className={`rounded-xl border p-3 text-center transition ${
                      pf.businessType === v
                        ? "border-secondary-500 bg-secondary-500/20 text-white"
                        : "border-white/10 bg-white/5 text-gray-400 hover:border-secondary-500/40"
                    }`}
                  >
                    <div className="text-2xl mb-1">{icon}</div>
                    <div className="text-xs font-semibold">{label}</div>
                  </button>
                ))}
              </div>

              <div className="mt-5 space-y-4">
                {[
                  {
                    label: "Business Name *",
                    key: "businessName",
                    type: "text",
                    ph: "Addis Tours & Hotels",
                    req: true,
                  },
                  {
                    label: "Email *",
                    key: "email",
                    type: "email",
                    ph: "info@yourbusiness.com",
                    req: true,
                  },
                  {
                    label: "Password *",
                    key: "password",
                    type: "password",
                    ph: "12+ chars, upper/lowercase, number & symbol",
                    req: true,
                  },
                  {
                    label: "Contact Email *",
                    key: "contactEmail",
                    type: "email",
                    ph: "contact@yourbusiness.com",
                    req: true,
                  },
                  {
                    label: "Contact Phone *",
                    key: "contactPhone",
                    type: "tel",
                    ph: "+251-911-234-567",
                    req: true,
                  },
                  {
                    label: "Address",
                    key: "address",
                    type: "text",
                    ph: "Bole Road, Addis Ababa",
                    req: false,
                  },
                ].map(({ label, key, type, ph, req }) => (
                  <div key={key}>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-400">
                      {label}
                    </label>
                    <input
                      required={req}
                      type={type}
                      placeholder={ph}
                      minLength={key === "password" ? 12 : undefined}
                      maxLength={key === "password" ? 128 : undefined}
                      pattern={
                        key === "password"
                          ? "(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z0-9]).{12,}"
                          : undefined
                      }
                      value={pf[key as keyof typeof pf]}
                      onChange={(e) =>
                        setPf((f) => ({ ...f, [key]: e.target.value }))
                      }
                      className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder-gray-500 focus:border-secondary-500 focus:outline-none focus:ring-2 focus:ring-secondary-500/20"
                    />
                  </div>
                ))}
              </div>

              <div className="mt-4 rounded-xl border border-yellow-500/20 bg-yellow-500/10 px-4 py-3 text-xs text-yellow-300">
                ℹ️ Your account will be reviewed by an admin before you can list
                services. This usually takes less than 24 hours.
              </div>

              <button
                type="submit"
                disabled={loading}
                className="mt-6 w-full rounded-xl bg-secondary-500 py-3.5 font-bold text-white shadow-lg shadow-secondary-500/25 transition hover:bg-secondary-400 disabled:opacity-50"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    Submitting…
                  </span>
                ) : (
                  "Submit for Verification →"
                )}
              </button>

              <p className="mt-4 text-center text-xs text-gray-500">
                Already have an account?{" "}
                <Link
                  href="/login"
                  className="text-secondary-400 hover:underline"
                >
                  Sign in
                </Link>
              </p>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
