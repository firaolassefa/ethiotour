"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { useEffect, useState } from "react";
import { connectSocket, onNotification, disconnectSocket } from "@/lib/socket";
import type { Notification } from "@/types";

const NAV_ITEMS = [
  { href: "/tourist/dashboard", label: "Home", icon: "🏠" },
  { href: "/tourist/destinations", label: "Destinations", icon: "🗺️" },
  { href: "/tourist/recommendations", label: "For You", icon: "✨" },
  { href: "/tourist/planner", label: "Planner", icon: "📅" },
  { href: "/tourist/search", label: "Search", icon: "🔍" },
  { href: "/tourist/bookings", label: "Bookings", icon: "📋" },
  { href: "/tourist/chatbot", label: "Chat", icon: "💬" },
  { href: "/tourist/language", label: "Translate", icon: "🌐" },
];

export default function TouristLayout({ children }: { children: React.ReactNode }) {
  const { user, accessToken, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [showNotif, setShowNotif] = useState(false);

  useEffect(() => {
    if (!accessToken) return;
    connectSocket(accessToken);
    onNotification((n: Notification) => {
      setNotifications((prev) => [n, ...prev].slice(0, 20));
    });
    return () => disconnectSocket();
  }, [accessToken]);

  async function handleLogout() {
    await logout();
    router.push("/login");
  }

  const unread = notifications.length;

  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <aside className="hidden w-64 flex-shrink-0 flex-col bg-gray-900 text-white md:flex">
        <div className="p-6">
          <h2 className="text-xl font-bold text-primary-400">EthioTour</h2>
          <p className="mt-1 truncate text-sm text-gray-400">{user?.name}</p>
        </div>
        <nav className="flex-1 px-4">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`mb-1 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${
                pathname.startsWith(item.href)
                  ? "bg-primary-600 text-white"
                  : "text-gray-300 hover:bg-gray-800"
              }`}
            >
              <span>{item.icon}</span>
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="p-4">
          <button
            onClick={handleLogout}
            className="w-full rounded-lg px-3 py-2 text-left text-sm text-gray-400 hover:bg-gray-800 hover:text-white"
          >
            🚪 Sign Out
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="flex flex-1 flex-col">
        {/* Top bar */}
        <header className="flex items-center justify-between border-b bg-white px-6 py-3 shadow-sm">
          <h1 className="text-sm font-medium text-gray-500 md:hidden">EthioTour</h1>
          <div className="ml-auto flex items-center gap-3">
            {/* Notifications */}
            <div className="relative">
              <button
                onClick={() => setShowNotif((v) => !v)}
                className="relative rounded-full p-2 hover:bg-gray-100"
                aria-label="Notifications"
              >
                🔔
                {unread > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-xs text-white">
                    {unread > 9 ? "9+" : unread}
                  </span>
                )}
              </button>
              {showNotif && (
                <div className="absolute right-0 top-full z-50 mt-2 w-80 rounded-xl border bg-white shadow-lg">
                  <div className="flex items-center justify-between border-b px-4 py-3">
                    <p className="font-semibold text-gray-800">Notifications</p>
                    <button
                      onClick={() => { setNotifications([]); setShowNotif(false); }}
                      className="text-xs text-gray-400 hover:text-gray-600"
                    >
                      Clear all
                    </button>
                  </div>
                  <ul className="max-h-72 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <li className="px-4 py-6 text-center text-sm text-gray-400">
                        No notifications
                      </li>
                    ) : (
                      notifications.map((n, i) => (
                        <li key={i} className="border-b px-4 py-3 text-sm last:border-0">
                          <p className="text-gray-800">{n.message}</p>
                          <p className="mt-0.5 text-xs text-gray-400">
                            {new Date(n.createdAt).toLocaleString()}
                          </p>
                        </li>
                      ))
                    )}
                  </ul>
                </div>
              )}
            </div>
            {/* Mobile nav */}
            <span className="text-sm font-medium text-gray-700 md:hidden">{user?.name}</span>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-auto bg-gray-50">{children}</main>

        {/* Mobile bottom nav */}
        <nav className="flex border-t bg-white md:hidden">
          {NAV_ITEMS.slice(0, 5).map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-1 flex-col items-center py-2 text-xs ${
                pathname.startsWith(item.href) ? "text-primary-600" : "text-gray-500"
              }`}
            >
              <span className="text-lg">{item.icon}</span>
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
