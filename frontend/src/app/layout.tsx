import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/lib/auth";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "EthioTour — Discover Ethiopia",
    template: "%s | EthioTour",
  },
  description:
    "AI-powered tourism platform connecting travelers with Ethiopian destinations, hotels, tour guides, and experiences.",
  keywords: ["Ethiopia", "tourism", "travel", "AI", "recommendations", "itinerary", "booking", "EthioTour"],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen bg-white antialiased">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
