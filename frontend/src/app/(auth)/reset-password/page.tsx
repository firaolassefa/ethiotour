"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import { ToastNotice } from "@/components/ui/ToastNotice";

const PASSWORD_PATTERN =
  "(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z0-9]).{12,}";
export default function ResetPasswordPage() {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [completed, setCompleted] = useState(false);
  useEffect(() => {
    setToken(new URLSearchParams(window.location.search).get("token") ?? "");
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password !== confirmation) {
      setNotice("The passwords do not match.");
      return;
    }
    if (!token) {
      setNotice("This reset link is missing or invalid. Request a new link.");
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      await api.post("/auth/reset-password", { token, password });
      setCompleted(true);
      window.setTimeout(() => router.replace("/login?reset=success"), 1800);
    } catch (error) {
      const data = (
        error as {
          response?: {
            data?: {
              error?: { message?: string; details?: Record<string, string[]> };
            };
            status?: number;
          };
        }
      )?.response?.data;
      const status = (error as { response?: { status?: number } })?.response
        ?.status;
      const message = data?.error?.message;
      setNotice(
        status && status >= 500
          ? "Password reset is temporarily unavailable. Please try again shortly."
          : (message ??
              data?.error?.details?.password?.[0] ??
              "This reset link is invalid or expired. Request a new one."),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth-page auth-page--compact min-h-screen flex">
      <div className="auth-page__visual auth-page__visual--lalibela">
        <img
          src="/images/destinations/lalibela.jpg"
          alt="Lalibela's rock-hewn churches"
        />
        <div className="auth-page__visual-shade" />
        <div className="auth-page__visual-copy">
          <Link href="/" className="auth-brand">
            <span className="auth-brand__mark">E</span>Ethio<span>Tour</span>
          </Link>
          <div>
            <p className="auth-eyebrow">A NEW BEGINNING</p>
            <h2>Keep your journey yours.</h2>
            <p>Choose a strong password you haven’t used on another site.</p>
          </div>
          <small>LALIBELA · AMHARA</small>
        </div>
      </div>
      <section className="auth-page__panel flex flex-1 items-center justify-center px-5 py-10 sm:px-10">
        <div className="auth-form w-full max-w-md">
          <Link href="/" className="auth-back">
            ← Back to Explore
          </Link>
          <p className="auth-kicker">SECURE ACCOUNT</p>
          <h1>Choose a new password</h1>
          <p className="auth-intro">
            Use at least 12 characters with uppercase, lowercase, a number, and
            a symbol.
          </p>
          {completed ? (
            <div className="auth-success" role="status">
              <strong>Password updated</strong>
              <p>Your password has been changed. Taking you to sign in…</p>
            </div>
          ) : (
            <form onSubmit={submit} className="auth-fields">
              <label htmlFor="new-password">New password</label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={12}
                maxLength={128}
                pattern={PASSWORD_PATTERN}
                title="At least 12 characters including uppercase, lowercase, a number and a symbol."
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <label htmlFor="confirm-password">Confirm new password</label>
              <input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={12}
                maxLength={128}
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
              />
              <button
                className="auth-submit"
                type="submit"
                disabled={busy || !token}
              >
                {busy ? "Updating…" : "Update password"}
              </button>
            </form>
          )}
          <p className="auth-bottom-link">
            <Link href="/forgot-password">Request another reset link</Link>
          </p>
        </div>
      </section>
      <ToastNotice message={notice} onClose={() => setNotice("")} />
    </main>
  );
}
