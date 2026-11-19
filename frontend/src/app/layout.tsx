import type { Metadata } from "next";
import { DM_Sans, Playfair_Display } from "next/font/google";
// @ts-ignore Next.js handles the global stylesheet at runtime.
import "./globals.css";
import { AuthProvider } from "@/lib/auth";
import { ThemeProvider } from "@/components/theme-provider";

const display = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});
const body = DM_Sans({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "EthioTour — Discover Ethiopia",
    template: "%s | EthioTour",
  },
  description:
    "AI-powered tourism platform connecting travelers with Ethiopian destinations, hotels, tour guides, and experiences.",
  keywords: [
    "Ethiopia",
    "tourism",
    "travel",
    "AI",
    "recommendations",
    "itinerary",
    "booking",
    "EthioTour",
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${body.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen antialiased">
        <ThemeProvider>
          <AuthProvider>{children}</AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
