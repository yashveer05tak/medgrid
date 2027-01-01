"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  LogOut,
  Receipt,
  Search,
  ShoppingBag,
  Store,
} from "lucide-react";
import { MedgridLogo } from "@/components/brand/MedgridLogo";
import { AssistantWidget } from "@/components/assistant/AssistantWidget";
import { CommandPalette } from "@/components/shell/CommandPalette";
import { Kbd } from "@/components/ui/primitives";
import type { ShellUser } from "@/components/shell/AppShell";

export function StorefrontShell({
  user,
  children,
}: {
  user: ShellUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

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

  const navLinks =
    user.role === "customer"
      ? [
          { href: "/", label: "Shop Medicines", icon: Store },
          { href: "/invoices", label: "My Orders", icon: Receipt },
        ]
      : [
          { href: "/", label: "Shop Medicines", icon: Store },
          { href: "/invoices", label: "My Orders", icon: Receipt },
          { href: "/billing", label: "Counter POS", icon: ShoppingBag },
        ];

  return (
    <div className="flex min-h-screen w-full flex-col bg-[var(--bg-store-canvas)] text-[var(--ink-primary)]">
      {/* Crisp Full-Width Retail Website Top Navbar */}
      <header className="no-print sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-white/95 backdrop-blur-sm">
        <div className="flex w-full items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8 xl:px-10">
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2.5">
              <MedgridLogo className="h-9 w-9 shrink-0" tone="emerald" />
              <div className="leading-tight">
                <p className="text-sm font-bold tracking-tight text-[var(--ink-primary)]">
                  Medgrid
                </p>
              </div>
            </Link>

            <nav className="hidden items-center gap-1 md:flex" aria-label="Store Navigation">
              {navLinks.map((link) => {
                const active =
                  link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
                const Icon = link.icon;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                      active
                        ? "bg-[var(--accent-soft)] text-[var(--accent-hover)]"
                        : "text-[var(--ink-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--ink-primary)]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {link.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Search medicines"
              className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2 text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] sm:hidden"
            >
              <Search className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="hidden cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] sm:flex sm:w-56"
            >
              <Search className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" />
              <span className="flex-1 truncate text-left">Search medicines...</span>
              <Kbd>Ctrl K</Kbd>
            </button>

            {user.role === "admin" ? (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--rail-bg)] bg-[var(--rail-bg)] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:border-[var(--accent-primary)] hover:bg-[var(--accent-primary)]"
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
                Admin Console
              </Link>
            ) : user.role === "staff" ? (
              <Link
                href="/staff"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--staff-rail-bg)] bg-[var(--staff-rail-bg)] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:border-[var(--staff-accent)] hover:bg-[var(--staff-accent)]"
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
                Staff Counter Desk
              </Link>
            ) : null}

            <div className="hidden items-center gap-2 border-l border-[var(--border-subtle)] pl-2.5 sm:flex">
              <span className="text-xs font-medium text-[var(--ink-primary)]">
                {user.name}
              </span>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              aria-label="Sign out"
              title="Sign out"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-muted)] hover:text-[var(--ink-primary)] disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{loggingOut ? "Leaving..." : "Sign out"}</span>
            </button>
          </div>
        </div>

        {/* Mobile Nav Strip */}
        <nav
          aria-label="Mobile Store Navigation"
          className="flex items-center gap-1 overflow-x-auto border-t border-[var(--border-subtle)] px-4 py-1.5 md:hidden"
        >
          {navLinks.map((link) => {
            const active =
              link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`shrink-0 rounded-md px-3 py-1 text-xs font-medium ${
                  active
                    ? "bg-[var(--accent-soft)] text-[var(--accent-hover)]"
                    : "text-[var(--ink-secondary)]"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
      </header>

      {/* Main Website Content — Full Screen */}
      <main className="w-full flex-1 px-4 py-6 sm:px-6 lg:px-8 xl:px-10 md:py-8">
        {children}
      </main>

      {/* Clean Pharmacy Footer */}
      <footer className="no-print border-t border-[var(--border-subtle)] bg-white">
        <div className="flex w-full flex-col gap-2 px-4 py-5 text-xs text-[var(--ink-muted)] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8 xl:px-10">
          <p>
            <strong className="font-semibold text-[var(--ink-primary)]">Medgrid</strong>
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[var(--ink-secondary)]">
            <span>Open 8:00 AM to 10:30 PM IST</span>
            <span>GST Tax Invoices</span>
          </div>
        </div>
      </footer>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        role={user.role}
      />
      {user.role !== "customer" ? <AssistantWidget role={user.role} /> : null}
    </div>
  );
}
