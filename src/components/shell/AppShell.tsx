"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  ClipboardList,
  ExternalLink,
  LogOut,
  Menu,
  Package,
  Pill,
  Plus,
  Receipt,
  Search,
  Settings,
  ShoppingBag,
  Truck,
  X,
} from "lucide-react";
import { fetchCatalog } from "@/lib/catalog-client";
import { MedgridLogo } from "@/components/brand/MedgridLogo";
import { AssistantWidget } from "@/components/assistant/AssistantWidget";
import { CommandPalette } from "@/components/shell/CommandPalette";
import { StaffShell } from "@/components/shell/StaffShell";
import { StorefrontShell } from "@/components/shell/StorefrontShell";
import { Kbd } from "@/components/ui/primitives";

export interface ShellUser {
  id: string;
  name: string;
  email: string;
  role: "admin" | "staff" | "customer";
  phone?: string;
  addressLine?: string;
  city?: string;
  state?: string;
  pincode?: string;
}

interface NavItem {
  href: string;
  label: string;
  group: "Counter" | "Stock" | "Backoffice";
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/admin", label: "Admin Console", group: "Counter", icon: Activity, adminOnly: true },
  { href: "/billing", label: "POS Billing", group: "Counter", icon: ShoppingBag },
  { href: "/invoices", label: "Invoices", group: "Counter", icon: Receipt },
  { href: "/inventory", label: "Medicines & Batches", group: "Stock", icon: Pill },
  { href: "/alerts", label: "Expiry & Reorder", group: "Stock", icon: AlertTriangle },
  { href: "/purchases", label: "Purchases", group: "Stock", icon: Package, adminOnly: true },
  { href: "/suppliers", label: "Suppliers", group: "Backoffice", icon: Truck, adminOnly: true },
  { href: "/ledger", label: "Stock Ledger", group: "Backoffice", icon: ClipboardList, adminOnly: true },
  { href: "/reports", label: "Reports & CSV", group: "Backoffice", icon: BarChart3, adminOnly: true },
  { href: "/settings", label: "Settings & Users", group: "Backoffice", icon: Settings, adminOnly: true },
];

const GROUPS: Array<NavItem["group"]> = ["Counter", "Stock", "Backoffice"];

export function AppShell({
  user,
  children,
}: {
  user: ShellUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const visibleItems = NAV_ITEMS.filter((item) => !item.adminOnly || user.role === "admin");

  useEffect(() => {
    // Pre-warm client catalog cache once per authenticated session for 0ms POS & Cmd+K search
    fetchCatalog().catch(() => {});
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      } else if (e.key === "Escape" && mobileOpen) {
        setMobileOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } catch {
      setLoggingOut(false);
    }
  }

  // 1. Customer / End Users ALWAYS see the bright full-width Storefront website.
  // 2. Anyone previewing `/` sees the Storefront (with a return button for Staff/Admin).
  if (user.role === "customer" || pathname === "/") {
    return <StorefrontShell user={user}>{children}</StorefrontShell>;
  }

  // 3. Counter Staff get their own distinct clinical slate/blue Counter Desk shell.
  if (user.role === "staff") {
    return <StaffShell user={user}>{children}</StaffShell>;
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[var(--rail-bg)] text-[var(--rail-ink)]">
      <div>
        <div className="flex items-center gap-3 border-b border-[var(--rail-border)] px-4 py-4">
          <MedgridLogo className="h-9 w-9 shrink-0" tone="emerald" />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold tracking-tight text-white">
              Medgrid
            </p>
            <p className="truncate text-xs text-[var(--rail-muted)]">
              Admin Console
            </p>
          </div>
        </div>

        <nav className="space-y-4 p-3" aria-label="Primary Navigation">
          {GROUPS.map((group) => {
            const items = visibleItems.filter((item) => item.group === group);
            if (items.length === 0) return null;
            return (
              <div key={group}>
                <p className="mb-1.5 px-2.5 text-xs font-medium text-[var(--rail-muted)]">
                  {group}
                </p>
                <div className="space-y-0.5">
                  {items.map((item) => {
                    const Icon = item.icon;
                    const active =
                      item.href === "/admin"
                        ? pathname === "/admin"
                        : pathname.startsWith(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        prefetch
                        aria-current={active ? "page" : undefined}
                        onClick={() => setMobileOpen(false)}
                        className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors duration-150 ${
                          active
                            ? "bg-[var(--accent-primary)] text-white"
                            : "text-[var(--rail-muted)] hover:bg-[var(--rail-surface)] hover:text-white"
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}

          <div className="border-t border-[var(--rail-border)] pt-3">
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-emerald-300 transition-colors hover:bg-[var(--rail-surface)] hover:text-white"
            >
              <ExternalLink className="h-4 w-4 shrink-0" />
              <span className="truncate">View Storefront</span>
            </Link>
          </div>
        </nav>
      </div>

      <div className="border-t border-[var(--rail-border)] p-3">
        <div className="mb-2.5 rounded-lg border border-[var(--rail-border)] bg-[var(--rail-surface)] px-3 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-xs font-semibold text-white">{user.name}</p>
            <span className="rounded bg-[var(--rail-bg)] px-1.5 py-0.5 text-xs font-medium text-emerald-300">
              {user.role === "admin" ? "Admin" : "Staff"}
            </span>
          </div>
          <p className="mt-0.5 truncate text-xs text-[var(--rail-muted)]">
            {user.email}
          </p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[var(--rail-border)] bg-transparent px-3 py-2 text-xs font-medium text-[var(--rail-muted)] transition-colors hover:bg-[var(--rail-surface)] hover:text-white disabled:opacity-50"
        >
          <LogOut className="h-3.5 w-3.5" />
          {loggingOut ? "Signing out..." : "Sign out"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)]">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 md:block">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div
          className="no-print fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Admin navigation menu"
        >
          <div className="w-64 shrink-0">{sidebarContent}</div>
          <div
            className="flex-1 bg-black/45"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="absolute right-4 top-4 cursor-pointer rounded-lg bg-white p-2 text-[var(--ink-primary)]"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      ) : null}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Utility Command Bar */}
        <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-white/95 px-4 py-2.5 backdrop-blur-sm md:px-7">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-white p-1.5 text-[var(--ink-primary)] md:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] sm:w-72"
            >
              <Search className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" />
              <span className="flex-1 truncate text-left">
                Quick jump or search medicine...
              </span>
              <span className="hidden sm:inline-flex">
                <Kbd>Ctrl K</Kbd>
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/billing"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-hover)]"
            >
              <Plus className="h-3.5 w-3.5" />
              New Bill
            </Link>
          </div>
        </header>

        <main className="w-full flex-1 px-4 py-5 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        role={user.role}
      />
      <AssistantWidget role={user.role} />
    </div>
  );
}
