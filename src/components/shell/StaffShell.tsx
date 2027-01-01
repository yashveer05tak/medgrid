"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ExternalLink,
  LogOut,
  Menu,
  Pill,
  Plus,
  Receipt,
  Search,
  ShoppingBag,
  Stethoscope,
  X,
} from "lucide-react";
import { fetchCatalog } from "@/lib/catalog-client";
import { MedgridLogo } from "@/components/brand/MedgridLogo";
import { AssistantWidget } from "@/components/assistant/AssistantWidget";
import { CommandPalette } from "@/components/shell/CommandPalette";
import { Kbd } from "@/components/ui/primitives";
import type { ShellUser } from "@/components/shell/AppShell";

const STAFF_NAV = [
  { href: "/staff", label: "Counter Desk", icon: Stethoscope },
  { href: "/billing", label: "POS Billing", icon: ShoppingBag },
  { href: "/invoices", label: "Shift Bills", icon: Receipt },
  { href: "/inventory", label: "Medicines & Batches", icon: Pill },
  { href: "/alerts", label: "Expiry Alerts", icon: AlertTriangle },
];

export function StaffShell({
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

  useEffect(() => {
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

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[var(--staff-rail-bg)] text-[var(--staff-rail-ink)]">
      <div>
        <div className="flex items-center gap-3 border-b border-[var(--staff-rail-border)] px-4 py-4">
          <MedgridLogo className="h-9 w-9 shrink-0" tone="staff" />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold tracking-tight text-white">
              Medgrid
            </p>
            <p className="truncate text-xs text-sky-300">
              Counter Staff Desk
            </p>
          </div>
        </div>

        <nav className="space-y-1 p-3" aria-label="Staff Counter Navigation">
          <p className="mb-1.5 px-2.5 text-xs font-medium text-[var(--staff-rail-muted)]">
            Shift Workspace
          </p>
          {STAFF_NAV.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/staff"
                ? pathname === "/staff"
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
                    ? "bg-[var(--staff-accent)] text-white"
                    : "text-[var(--staff-rail-muted)] hover:bg-[var(--staff-rail-surface)] hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}

          <div className="mt-4 border-t border-[var(--staff-rail-border)] pt-3">
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-sky-300 transition-colors hover:bg-[var(--staff-rail-surface)] hover:text-white"
            >
              <ExternalLink className="h-4 w-4 shrink-0" />
              <span className="truncate">Preview Storefront</span>
            </Link>
          </div>
        </nav>
      </div>

      <div className="border-t border-[var(--staff-rail-border)] p-3">
        <div className="mb-2.5 rounded-lg border border-[var(--staff-rail-border)] bg-[var(--staff-rail-surface)] px-3 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-xs font-semibold text-white">{user.name}</p>
            <span className="rounded bg-sky-900/80 px-1.5 py-0.5 text-xs font-semibold text-sky-200">
              Staff
            </span>
          </div>
          <p className="mt-0.5 truncate text-xs text-[var(--staff-rail-muted)]">
            {user.email}
          </p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[var(--staff-rail-border)] bg-transparent px-3 py-2 text-xs font-medium text-[var(--staff-rail-muted)] transition-colors hover:bg-[var(--staff-rail-surface)] hover:text-white disabled:opacity-50"
        >
          <LogOut className="h-3.5 w-3.5" />
          {loggingOut ? "Signing out..." : "Sign out"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full bg-[var(--bg-staff-canvas)]">
      {/* Desktop Staff Slate Rail */}
      <aside className="no-print hidden w-64 shrink-0 md:block">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div
          className="no-print fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Staff navigation menu"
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

      {/* Main Content — Full Viewport Width */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-sky-200/70 bg-white/95 px-4 py-2.5 backdrop-blur-sm md:px-7">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-white p-1.5 text-[var(--ink-primary)] md:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="hidden rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-800 sm:inline-flex">
              Counter Staff Mode
            </span>
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-staff-canvas)] px-3 py-1.5 text-xs text-[var(--ink-secondary)] transition-colors hover:border-sky-300 hover:text-[var(--ink-primary)] sm:w-80"
            >
              <Search className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" />
              <span className="flex-1 truncate text-left">
                Search medicine, batch, or bill...
              </span>
              <span className="hidden sm:inline-flex">
                <Kbd>Ctrl K</Kbd>
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/billing"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--staff-accent)] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--staff-accent-hover)]"
            >
              <Plus className="h-3.5 w-3.5" />
              Start POS Bill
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
