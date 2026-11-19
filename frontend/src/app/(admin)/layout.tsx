"use client";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { AppSidebar } from "@/components/ui/AppSidebar";
const NAV_ITEMS = [
  { href: "/admin/dashboard", label: "Dashboard", icon: "⌂" },
  { href: "/admin/destinations", label: "Destinations", icon: "◈" },
  { href: "/admin/providers", label: "Providers", icon: "♙" },
  { href: "/admin/listings", label: "Listings", icon: "▤" },
  { href: "/admin/moderation", label: "Moderation", icon: "✓" },
];
export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isLoading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  useEffect(() => {
    if (isLoading) return;
    if (!user) router.replace("/login");
    else if (user.role !== "ADMIN")
      router.replace(
        user.role === "SERVICE_PROVIDER"
          ? "/provider/dashboard"
          : "/tourist/dashboard",
      );
  }, [isLoading, user, router]);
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
  if (user.role !== "ADMIN")
    return (
      <div className="session-check" role="status">
        Opening your dashboard…
      </div>
    );
  return (
    <div className="ethio-app-shell">
      <AppSidebar items={NAV_ITEMS} title="EthioTour Admin" />
      <div className="ethio-app-main">
        <header className="ethio-topbar">
          <div>
            <span className="ethio-topbar__eyebrow">
              ETHIOTOUR · MANAGEMENT
            </span>
            <span className="ethio-topbar__route">
              {NAV_ITEMS.find((item) => pathname.startsWith(item.href))
                ?.label ?? "Admin"}
            </span>
          </div>
        </header>
        <main className="ethio-app-content">{children}</main>
      </div>
    </div>
  );
}
