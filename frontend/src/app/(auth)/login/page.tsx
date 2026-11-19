"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/lib/auth";
import { ToastNotice } from "@/components/ui/ToastNotice";
export default function LoginPage() {
  const router = useRouter();
  const [registered, setRegistered] = useState(false);
  useEffect(() => {
    setRegistered(
      new URLSearchParams(window.location.search).get("registered") === "1",
    );
  }, []);
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email, password);
      const role = document.cookie
        .split("; ")
        .find((c) => c.startsWith("userRole="))
        ?.split("=")[1];
      if (role === "ADMIN") router.push("/admin/dashboard");
      else if (role === "SERVICE_PROVIDER") router.push("/provider/dashboard");
      else router.push("/tourist/dashboard");
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response
        ?.status;
      setError(
        status === 401
          ? "Invalid email or password. Check your details and try again."
          : status && status >= 500
            ? "Sign-in is temporarily unavailable. Please try again shortly."
            : "We couldn't reach EthioTour. Check your connection and try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page min-h-screen flex">
      {/* ── Left decorative panel ────────────────────────────── */}
      <div className="auth-page__visual auth-page__visual--simien hidden lg:flex lg:w-1/2 relative overflow-hidden">
        <img
          src="/images/destinations/simien.jpg"
          alt="Ethiopia"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-gray-950/80 via-gray-950/50 to-primary-900/60" />
        <div className="relative z-10 flex flex-col justify-between p-8 w-full">
          <div className="flex items-center gap-2">
            <span className="text-xl">🦁</span>
            <span className="text-xl font-bold text-white">
              Ethio<span className="text-primary-400">Tour</span>
            </span>
          </div>

          <div>
            <h2 className="text-3xl font-extrabold leading-snug text-white">
              Discover the soul
              <br />
              of Ethiopia
            </h2>
            <p className="mt-2 text-sm text-white/60 leading-relaxed">
              Book verified hotels, choose licensed tour guides, and plan your
              perfect Ethiopian journey with AI.
            </p>

            {/* Destination preview chips */}
            <div className="mt-5 flex flex-wrap gap-1.5">
              {[
                "🏛 Lalibela",
                "🌋 Danakil",
                "🦁 Simien Mountains",
                "🏙 Addis Ababa",
                "🏺 Axum",
                "🌿 Omo Valley",
              ].map((d) => (
                <span
                  key={d}
                  className="rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-xs text-white/70 backdrop-blur-sm"
                >
                  {d}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── Right login panel ────────────────────────────────── */}
      <div className="auth-page__panel flex flex-1 flex-col items-center justify-center overflow-y-auto px-4 py-8 sm:px-6 sm:py-10">
        <div className="w-full max-w-sm">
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

          <h1 className="text-2xl font-extrabold text-white sm:text-3xl">
            Welcome back
          </h1>
          <p className="mt-1.5 text-sm text-gray-400">
            Sign in to continue your journey.
          </p>

          {registered && (
            <p
              role="status"
              className="mt-4 rounded-xl border border-green-500/20 bg-green-500/10 px-4 py-3 text-sm text-green-300"
            >
              Thank you for registering successfully. Please sign in with your
              new account.
            </p>
          )}
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-400">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="you@example.com"
                className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder-gray-500 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-400">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPass ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 pr-12 text-sm text-white placeholder-gray-500 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 text-sm"
                >
                  {showPass ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            <div className="-mt-1 flex justify-end">
              <Link href="/forgot-password" className="auth-secondary-link">
                Forgot password?
              </Link>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-primary-500 py-3.5 font-bold text-white shadow-lg shadow-primary-500/25 transition hover:bg-primary-400 disabled:opacity-50"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  Signing in…
                </span>
              ) : (
                "Sign In →"
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-gray-500">
            Don&apos;t have an account?{" "}
            <Link
              href="/register"
              className="font-semibold text-primary-400 hover:underline"
            >
              Create one free
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
