"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import api from "@/lib/api";
import { ToastNotice } from "@/components/ui/ToastNotice";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [notice, setNotice] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    try {
      await api.post("/auth/forgot-password", { email });
      setSubmitted(true);
    } catch (error) {
      const status = (error as { response?: { status?: number } })?.response
        ?.status;
      setNotice(
        status && status >= 500
          ? "Password reset is temporarily unavailable. Please try again shortly."
          : "We couldn't send the request. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth-page auth-page--compact min-h-screen flex">
      <div className="auth-page__visual auth-page__visual--simien">
        <img
          src="/images/destinations/simien.jpg"
          alt="The highland landscape of the Simien Mountains"
        />
        <div className="auth-page__visual-shade" />
        <div className="auth-page__visual-copy">
          <Link href="/" className="auth-brand">
            <span className="auth-brand__mark">E</span>Ethio<span>Tour</span>
          </Link>
          <div>
            <p className="auth-eyebrow">WELCOME BACK TO THE JOURNEY</p>
            <h2>Your next Ethiopian story is waiting.</h2>
            <p>Recover your account securely and return to exploring.</p>
          </div>
          <small>SIMIEN MOUNTAINS · AMHARA</small>
        </div>
      </div>
      <section className="auth-page__panel flex flex-1 items-center justify-center px-5 py-10 sm:px-10">
        <div className="auth-form w-full max-w-md">
          <Link href="/" className="auth-back">
            ← Back to Explore
          </Link>
          <p className="auth-kicker">ACCOUNT RECOVERY</p>
          <h1>Forgot your password?</h1>
          <p className="auth-intro">
            Enter the email address you used to register. If there is an
            account, we’ll send a secure reset link.
          </p>
          {submitted ? (
            <div className="auth-success" role="status">
              <strong>Check your inbox</strong>
              <p>
                If an account matches that email, a password reset link has been
                sent. The link expires in 30 minutes.
              </p>
            </div>
          ) : (
            <form onSubmit={submit} className="auth-fields">
              <label htmlFor="reset-email">Email address</label>
              <input
                id="reset-email"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
              />
              <button className="auth-submit" type="submit" disabled={busy}>
                {busy ? "Sending…" : "Send reset link"}
              </button>
            </form>
          )}
          <p className="auth-bottom-link">
            <Link href="/login">← Return to sign in</Link>
          </p>
        </div>
      </section>
      <ToastNotice message={notice} onClose={() => setNotice("")} />
    </main>
  );
}
