"use client";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { connectSocket, onNotification, disconnectSocket } from "@/lib/socket";
import type { Notification } from "@/types";
import { AppSidebar } from "@/components/ui/AppSidebar";
const NAV_ITEMS = [
  { href: "/provider/dashboard", label: "Dashboard", icon: "⌂" },
  { href: "/provider/listings", label: "My Listings", icon: "▤" },
  { href: "/provider/guides", label: "Tour Guides", icon: "♧" },
  { href: "/provider/bookings", label: "Bookings", icon: "▦" },
];
export default function ProviderLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, accessToken, isLoading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  useEffect(() => {
    if (isLoading) return;
    if (!user) router.replace("/login");
    else if (user.role !== "SERVICE_PROVIDER")
      router.replace(
        user.role === "ADMIN" ? "/admin/dashboard" : "/tourist/dashboard",
      );
  }, [isLoading, user, router]);
  useEffect(() => {
    if (!accessToken) return;
    connectSocket(accessToken);
    onNotification((_item: Notification) => undefined);
    return () => disconnectSocket();
  }, [accessToken]);
  if (isLoading)
    return (
      <div className="session-check" role="status">
        Checking your session…
      </div>
    );
  if (!user)
    return (
      <div className="session-check" role="status">
        Your session has ended. Returning to sign in…
      </div>
    );
  if (user.role !== "SERVICE_PROVIDER")
    return (
      <div className="session-check" role="status">
        Opening your dashboard…
      </div>
    );
  return (
    <div className="ethio-app-shell">
      <AppSidebar items={NAV_ITEMS} title="EthioTour Partner" />
      <div className="ethio-app-main">
        <header className="ethio-topbar">
          <div>
            <span className="ethio-topbar__eyebrow">
              ETHIOTOUR · PARTNER SPACE
            </span>
            <span className="ethio-topbar__route">
              {NAV_ITEMS.find((item) => pathname.startsWith(item.href))
                ?.label ?? "Partner portal"}
            </span>
          </div>
        </header>
        <main className="ethio-app-content">{children}</main>
      </div>
    </div>
  );
}
