"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";

const NAV_ITEMS = [
  { href: "/admin/dashboard", label: "Dashboard", icon: "📊" },
  { href: "/admin/destinations", label: "Destinations", icon: "🗺️" },
  { href: "/admin/providers", label: "Providers", icon: "🏢" },
  { href: "/admin/listings", label: "Listings", icon: "📋" },
  { href: "/admin/moderation", label: "Moderation", icon: "🛡️" },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    await logout();
    router.push("/login");
  }

  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-60 flex-shrink-0 flex-col bg-gray-950 text-white md:flex">
        <div className="p-6">
          <h2 className="text-lg font-bold text-red-400">Admin Console</h2>
          <p className="mt-1 truncate text-sm text-gray-400">{user?.name ?? "Administrator"}</p>
        </div>
        <nav className="flex-1 px-4">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`mb-1 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${
                pathname.startsWith(item.href)
                  ? "bg-red-700 text-white"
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
            className="w-full rounded-lg px-3 py-2 text-left text-sm text-gray-400 hover:bg-gray-800"
          >
            🚪 Sign Out
          </button>
        </div>
      </aside>
      <main className="flex-1 overflow-auto bg-gray-50">{children}</main>
    </div>
  );
}
