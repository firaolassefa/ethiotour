"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { ThemeToggle } from "@/components/theme-provider";

export type SidebarItem = { href: string; label: string; icon: string };

export function AppSidebar({
  items,
  title = "EthioTour",
}: {
  items: SidebarItem[];
  title?: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  async function signOut() {
    await logout();
    router.replace("/login");
  }
  return (
    <>
      <aside
        className={`ethio-sidebar ${collapsed ? "ethio-sidebar--collapsed" : ""}`}
      >
        <div className="ethio-sidebar__brand-row">
          <Link
            href="/"
            className="ethio-sidebar__brand"
            aria-label="EthioTour home"
          >
            <span className="ethio-sidebar__logo">E</span>
            {!collapsed && <span>{title}</span>}
          </Link>
          <button
            className="ethio-sidebar__collapse"
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand" : "Collapse"}
          >
            {collapsed ? "›" : "‹"}
          </button>
        </div>
        <div className="ethio-sidebar__profile">
          <span className="ethio-sidebar__avatar">
            {(user?.name || user?.email || "T").slice(0, 1).toUpperCase()}
          </span>
          {!collapsed && (
            <span className="ethio-sidebar__profile-name">
              {user?.name || "Traveler"}
            </span>
          )}
        </div>
        <nav className="ethio-sidebar__nav" aria-label="Main navigation">
          {items.map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`ethio-sidebar__item ${active ? "is-active" : ""}`}
                aria-current={active ? "page" : undefined}
                title={collapsed ? item.label : undefined}
              >
                <span className="ethio-sidebar__icon" aria-hidden="true">
                  {item.icon}
                </span>
                {!collapsed && <span>{item.label}</span>}
              </Link>
            );
          })}
        </nav>
        {!collapsed && (
          <div className="ethio-sidebar__explore">
            <span>Explore · Connect · Belong</span>
            <small>Thoughtful journeys across Ethiopia</small>
          </div>
        )}
        <div className="ethio-sidebar__footer">
          <ThemeToggle />
          <button
            className="ethio-sidebar__signout"
            onClick={() => void signOut()}
            type="button"
            title="Sign out"
          >
            <span aria-hidden="true">↪</span>
            {!collapsed && <span>Sign out</span>}
          </button>
        </div>
      </aside>
      <nav className="ethio-mobile-nav" aria-label="Mobile navigation">
        {items.slice(0, 5).map((item) => {
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={active ? "is-active" : ""}
            >
              <span aria-hidden="true">{item.icon}</span>
              <small>{item.label}</small>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
