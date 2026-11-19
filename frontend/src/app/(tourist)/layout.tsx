"use client";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { connectSocket, onNotification, disconnectSocket } from "@/lib/socket";
import type { Notification } from "@/types";
import { AppSidebar } from "@/components/ui/AppSidebar";
const NAV_ITEMS = [
  { href: "/tourist/dashboard", label: "Home", icon: "⌂" },
  { href: "/tourist/destinations", label: "Destinations", icon: "◈" },
  { href: "/tourist/recommendations", label: "For You", icon: "✦" },
  { href: "/tourist/planner", label: "Planner", icon: "▦" },
  { href: "/tourist/search", label: "Search", icon: "⌕" },
  { href: "/tourist/bookings", label: "Bookings", icon: "▤" },
  { href: "/tourist/chatbot", label: "Chat", icon: "◌" },
  { href: "/tourist/language", label: "Translate", icon: "文" },
];
export default function TouristLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, accessToken, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [showNotif, setShowNotif] = useState(false);
  useEffect(() => {
    if (isLoading) return;
    if (!user) router.replace("/login");
    else if (user.role !== "TOURIST")
      router.replace(
        user.role === "ADMIN" ? "/admin/dashboard" : "/provider/dashboard",
      );
  }, [isLoading, user, router]);
  useEffect(() => {
    if (!accessToken) return;
    connectSocket(accessToken);
    onNotification((item: Notification) =>
      setNotifications((current) => [item, ...current].slice(0, 20)),
    );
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
  if (user.role !== "TOURIST")
    return (
      <div className="session-check" role="status">
        Opening your dashboard…
      </div>
    );
  const unread = notifications.length;
  return (
    <div
      className={`ethio-app-shell${pathname === "/tourist/chatbot" ? " ethio-app-shell--chat" : ""}`}
    >
      <AppSidebar items={NAV_ITEMS} />
      <div className="ethio-app-main">
        <header className="ethio-topbar">
          <div>
            <span className="ethio-topbar__eyebrow">
              ETHIOTOUR · YOUR TRAVEL SPACE
            </span>
            <span className="ethio-topbar__route">
              {NAV_ITEMS.find((item) => pathname.startsWith(item.href))
                ?.label ?? "Explore"}
            </span>
          </div>
          <div className="relative">
            <button
              className="ethio-notification-button"
              onClick={() => setShowNotif((value) => !value)}
              type="button"
              aria-label="Notifications"
            >
              ♧{unread > 0 && <span>{unread > 9 ? "9+" : unread}</span>}
            </button>
            {showNotif && (
              <div className="ethio-notifications">
                <div className="ethio-notifications__head">
                  <strong>Notifications</strong>
                  <button
                    type="button"
                    onClick={() => {
                      setNotifications([]);
                      setShowNotif(false);
                    }}
                  >
                    Clear all
                  </button>
                </div>
                {notifications.length === 0 ? (
                  <p className="ethio-notifications__empty">
                    You’re all caught up.
                  </p>
                ) : (
                  notifications.map((item, index) => (
                    <div
                      className="ethio-notifications__item"
                      key={`${item.createdAt}-${index}`}
                    >
                      <strong>{item.message}</strong>
                      <small>{new Date(item.createdAt).toLocaleString()}</small>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </header>
        <main className="ethio-app-content">{children}</main>
      </div>
    </div>
  );
}
