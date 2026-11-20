"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import { USD_TO_ETB } from "@/lib/price";

interface Booking {
  id: string;
  status: string;
  startDate: string;
  endDate: string;
  guestCount: number;
  listing: { name: string; price: number; provider: { businessName: string } };
}

interface Receipt {
  txRef: string;
  amountETB: number;
  method: string;
  paidAt: string;
  listingName: string;
  providerName: string;
  touristName: string;
  touristEmail: string;
  bookingId: string;
}

const METHODS = [
  { id: "telebirr",  label: "Telebirr",       icon: "📱", color: "#0066cc", desc: "Pay with your Telebirr mobile wallet" },
  { id: "cbe_birr",  label: "CBE Birr",        icon: "🏦", color: "#006633", desc: "Commercial Bank of Ethiopia mobile banking" },
  { id: "awash",     label: "Awash Bank",      icon: "💳", color: "#cc3300", desc: "Awash Bank mobile & internet banking" },
  { id: "card",      label: "Visa / Mastercard", icon: "💳", color: "#1a1a2e", desc: "Pay with debit or credit card" },
];

export default function PaymentPage() {
  const router = useRouter();
  const [bookingId, setBookingId] = useState<string | null>(null);
  const [paymentStatus, setPaymentStatus] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setBookingId(params.get("bookingId"));
    setPaymentStatus(params.get("payment"));
    const stored = sessionStorage.getItem("ethiotour_receipt");
    if (stored) { try { setReceipt(JSON.parse(stored) as Receipt); } catch { /* ignore */ } }
  }, []);

  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState("");
  const [selectedMethod, setSelectedMethod] = useState("telebirr");
  const [step, setStep] = useState<"select" | "confirm" | "processing" | "done">("select");

  useEffect(() => {
    if (!bookingId) { setLoading(false); return; }
    api.get("/tourist/bookings")
      .then((res) => {
        const all = res.data.data as Booking[];
        setBooking(all.find((b) => b.id === bookingId) ?? null);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [bookingId]);

  async function handlePay() {
    if (!bookingId) return;
    setStep("processing");
    setPaying(true);
    setError("");
    try {
      const res = await api.post("/payments/mock", { bookingId, method: selectedMethod });
      const data = res.data.data as Receipt;
      sessionStorage.setItem("ethiotour_receipt", JSON.stringify(data));
      setReceipt(data);
      setStep("done");
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { error?: { message?: string } } } })
          ?.response?.data?.error?.message ?? "Payment failed. Please try again."
      );
      setStep("confirm");
    } finally {
      setPaying(false);
    }
  }

  // ── Receipt screen ───────────────────────────────────────────────────────────
  if (step === "done" && receipt) {
    return (
      <div style={{ minHeight: "100vh", background: "var(--page)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
        <div style={{ width: "100%", maxWidth: 480, background: "var(--surface)", borderRadius: 20, overflow: "hidden", boxShadow: "0 8px 40px rgba(0,0,0,0.12)" }}>
          {/* Green header */}
          <div style={{ background: "#285b43", padding: "32px 24px", textAlign: "center" }}>
            <div style={{ fontSize: 56, marginBottom: 8 }}>✅</div>
            <div style={{ color: "white", fontSize: 22, fontWeight: 700 }}>Payment Successful!</div>
            <div style={{ color: "rgba(255,255,255,0.8)", fontSize: 14, marginTop: 4 }}>Your booking is confirmed</div>
          </div>

          {/* Receipt body */}
          <div style={{ padding: "24px 28px" }}>
            <div style={{ background: "var(--surface-soft)", borderRadius: 12, padding: "20px", marginBottom: 20 }}>
              <div style={{ textAlign: "center", marginBottom: 16 }}>
                <div style={{ fontSize: 13, color: "var(--muted)", marginBottom: 4 }}>Total Paid</div>
                <div style={{ fontSize: 36, fontWeight: 800, color: "#285b43" }}>
                  ETB {receipt.amountETB.toLocaleString()}
                </div>
                <div style={{ fontSize: 12, color: "var(--muted)" }}>via {receipt.method.replace("_", " ").toUpperCase()}</div>
              </div>

              {/* Receipt rows */}
              {[
                ["Transaction ID", receipt.txRef],
                ["Service", receipt.listingName],
                ["Provider", receipt.providerName],
                ["Paid by", receipt.touristName],
                ["Email", receipt.touristEmail],
                ["Date & Time", new Date(receipt.paidAt).toLocaleString()],
              ].map(([label, value]) => (
                <div key={label} style={{ display: "flex", justifyContent: "space-between", padding: "7px 0", borderBottom: "1px dashed var(--line)", fontSize: 13 }}>
                  <span style={{ color: "var(--muted)" }}>{label}</span>
                  <span style={{ fontWeight: 600, color: "var(--text)", maxWidth: "60%", textAlign: "right", wordBreak: "break-all" }}>{value}</span>
                </div>
              ))}
            </div>

            {/* Stamp */}
            <div style={{ textAlign: "center", marginBottom: 20 }}>
              <div style={{ display: "inline-block", border: "3px solid #285b43", borderRadius: 8, padding: "6px 20px", color: "#285b43", fontWeight: 800, fontSize: 15, letterSpacing: 2, transform: "rotate(-3deg)" }}>
                PAID ✓
              </div>
            </div>

            <button
              onClick={() => { sessionStorage.removeItem("ethiotour_receipt"); router.push("/tourist/bookings"); }}
              style={{ width: "100%", background: "#285b43", color: "white", border: "none", borderRadius: 12, padding: "14px", fontWeight: 700, fontSize: 15, cursor: "pointer" }}
            >
              View My Bookings
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── Processing screen ────────────────────────────────────────────────────────
  if (step === "processing") {
    const method = METHODS.find(m => m.id === selectedMethod);
    return (
      <div style={{ minHeight: "100vh", background: "var(--page)", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center", padding: 40 }}>
          <div style={{ fontSize: 56, marginBottom: 16 }}>{method?.icon ?? "💳"}</div>
          <div style={{ width: 48, height: 48, border: "4px solid #e4eee5", borderTopColor: "#285b43", borderRadius: "50%", animation: "spin 1s linear infinite", margin: "0 auto 20px" }} />
          <div style={{ fontSize: 20, fontWeight: 700, color: "var(--text)", marginBottom: 8 }}>Processing Payment…</div>
          <div style={{ color: "var(--muted)", fontSize: 14 }}>Please wait while we confirm your {method?.label} payment</div>
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </div>
      </div>
    );
  }

  if (!bookingId || (!loading && !booking)) {
    return (
      <div style={{ padding: 40, textAlign: "center", color: "var(--muted)" }}>
        No booking selected. <button onClick={() => router.back()} style={{ color: "#285b43", textDecoration: "underline", background: "none", border: "none", cursor: "pointer" }}>Go back</button>
      </div>
    );
  }

  if (loading) {
    return <div style={{ display: "flex", height: 200, alignItems: "center", justifyContent: "center" }}><div style={{ width: 40, height: 40, border: "4px solid #e4eee5", borderTopColor: "#285b43", borderRadius: "50%", animation: "spin 1s linear infinite" }} /><style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style></div>;
  }

  const total = (booking!.listing.price * booking!.guestCount * USD_TO_ETB);
  const method = METHODS.find(m => m.id === selectedMethod)!;

  // ── Confirm step ─────────────────────────────────────────────────────────────
  if (step === "confirm") {
    return (
      <div style={{ minHeight: "100vh", background: "var(--page)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
        <div style={{ width: "100%", maxWidth: 460, background: "var(--surface)", borderRadius: 20, padding: "28px", boxShadow: "0 4px 24px rgba(0,0,0,0.08)" }}>
          <button onClick={() => setStep("select")} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)", fontSize: 14, marginBottom: 16 }}>← Back</button>
          <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 20 }}>Confirm Payment</h2>

          {/* Selected method */}
          <div style={{ background: "var(--accent-soft)", borderRadius: 12, padding: "14px 16px", marginBottom: 20, display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ fontSize: 28 }}>{method.icon}</span>
            <div>
              <div style={{ fontWeight: 700, color: "var(--accent-strong)" }}>{method.label}</div>
              <div style={{ fontSize: 12, color: "var(--muted)" }}>{method.desc}</div>
            </div>
          </div>

          {/* Summary */}
          <div style={{ background: "var(--surface-soft)", borderRadius: 12, padding: "16px", marginBottom: 20 }}>
            {[
              ["Service", booking!.listing.name],
              ["Provider", booking!.listing.provider.businessName],
              ["Guests", String(booking!.guestCount)],
              ["Check-in", new Date(booking!.startDate).toLocaleDateString()],
              ["Check-out", new Date(booking!.endDate).toLocaleDateString()],
            ].map(([l, v]) => (
              <div key={l} style={{ display: "flex", justifyContent: "space-between", padding: "5px 0", fontSize: 13 }}>
                <span style={{ color: "var(--muted)" }}>{l}</span>
                <span style={{ fontWeight: 600 }}>{v}</span>
              </div>
            ))}
            <div style={{ display: "flex", justifyContent: "space-between", borderTop: "2px solid var(--line)", marginTop: 10, paddingTop: 10, fontWeight: 800, fontSize: 16 }}>
              <span>Total</span>
              <span style={{ color: "#285b43" }}>ETB {Math.round(total).toLocaleString()}</span>
            </div>
          </div>

          {error && <div style={{ background: "#fde8e0", color: "#8b3a1f", borderRadius: 8, padding: "10px 14px", fontSize: 13, marginBottom: 16 }}>{error}</div>}

          <button
            onClick={handlePay}
            disabled={paying}
            style={{ width: "100%", background: "#285b43", color: "white", border: "none", borderRadius: 12, padding: "15px", fontWeight: 800, fontSize: 16, cursor: "pointer", opacity: paying ? 0.6 : 1 }}
          >
            {paying ? "Processing…" : `Pay ETB ${Math.round(total).toLocaleString()} via ${method.label}`}
          </button>
        </div>
      </div>
    );
  }

  // ── Select method step ───────────────────────────────────────────────────────
  return (
    <div style={{ minHeight: "100vh", background: "var(--page)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div style={{ width: "100%", maxWidth: 480, background: "var(--surface)", borderRadius: 20, padding: "28px", boxShadow: "0 4px 24px rgba(0,0,0,0.08)" }}>
        <h1 style={{ fontSize: 22, fontWeight: 800, marginBottom: 4 }}>💳 Complete Payment</h1>
        <p style={{ color: "var(--muted)", fontSize: 14, marginBottom: 24 }}>Select your payment method</p>

        {/* Amount banner */}
        <div style={{ background: "#285b43", borderRadius: 14, padding: "18px 20px", marginBottom: 24, textAlign: "center" }}>
          <div style={{ color: "rgba(255,255,255,0.8)", fontSize: 13 }}>Total Amount</div>
          <div style={{ color: "white", fontSize: 32, fontWeight: 800 }}>ETB {Math.round(total).toLocaleString()}</div>
          <div style={{ color: "rgba(255,255,255,0.7)", fontSize: 12 }}>{booking!.listing.name} · {booking!.guestCount} guest{booking!.guestCount > 1 ? "s" : ""}</div>
        </div>

        {/* Payment methods */}
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 24 }}>
          {METHODS.map(m => (
            <button
              key={m.id}
              onClick={() => setSelectedMethod(m.id)}
              style={{
                display: "flex", alignItems: "center", gap: 14,
                padding: "14px 16px", borderRadius: 12, cursor: "pointer",
                border: selectedMethod === m.id ? `2px solid ${m.color}` : "2px solid var(--line)",
                background: selectedMethod === m.id ? "var(--accent-soft)" : "var(--surface)",
                transition: "all 0.15s",
              }}
            >
              <span style={{ fontSize: 28 }}>{m.icon}</span>
              <div style={{ flex: 1, textAlign: "left" }}>
                <div style={{ fontWeight: 700, fontSize: 14, color: "var(--text)" }}>{m.label}</div>
                <div style={{ fontSize: 12, color: "var(--muted)" }}>{m.desc}</div>
              </div>
              <div style={{
                width: 20, height: 20, borderRadius: "50%",
                border: `2px solid ${selectedMethod === m.id ? m.color : "var(--line)"}`,
                background: selectedMethod === m.id ? m.color : "transparent",
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>
                {selectedMethod === m.id && <div style={{ width: 8, height: 8, borderRadius: "50%", background: "white" }} />}
              </div>
            </button>
          ))}
        </div>

        <button
          onClick={() => setStep("confirm")}
          style={{ width: "100%", background: "#285b43", color: "white", border: "none", borderRadius: 12, padding: "15px", fontWeight: 800, fontSize: 16, cursor: "pointer", marginBottom: 10 }}
        >
          Continue →
        </button>
        <button
          onClick={() => router.back()}
          style={{ width: "100%", background: "none", border: "2px solid var(--line)", borderRadius: 12, padding: "13px", fontWeight: 600, fontSize: 14, cursor: "pointer", color: "var(--muted)" }}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
