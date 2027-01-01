import Link from "next/link";
import {
  ClipboardList,
  Clock,
  LayoutDashboard,
  MapPin,
  Receipt,
  ShieldCheck,
  ShoppingBag,
  Stethoscope,
} from "lucide-react";
import { MedgridLogo } from "@/components/brand/MedgridLogo";

const WORKSPACES = [
  {
    key: "customer",
    title: "Customer Storefront",
    description:
      "Browse live medicine availability, keep delivery addresses saved, and download GST bills after every order.",
    href: "/login?portal=customer",
    cta: "Open customer sign in",
    icon: ShoppingBag,
    accent: "text-[var(--accent-primary)]",
    iconBg: "bg-[var(--accent-soft)] text-[var(--accent-hover)]",
    border: "border-emerald-200 hover:border-[var(--accent-primary)]",
  },
  {
    key: "staff",
    title: "Counter Staff Desk",
    description:
      "Dedicated shift workspace for fast POS billing, automatic earliest-expiry batch picks, and expiry safety alerts.",
    href: "/login?portal=staff",
    cta: "Open staff sign in",
    icon: Stethoscope,
    accent: "text-[var(--staff-accent)]",
    iconBg: "bg-[var(--staff-accent-soft)] text-[var(--staff-accent)]",
    border: "border-sky-200 hover:border-[var(--staff-accent)]",
  },
  {
    key: "admin",
    title: "Store Admin Console",
    description:
      "Full revenue visibility, supplier purchase receipts, stock ledger audits, CSV exports, and staff account controls.",
    href: "/login?portal=admin",
    cta: "Open admin sign in",
    icon: LayoutDashboard,
    accent: "text-[var(--ink-primary)]",
    iconBg: "bg-[var(--bg-muted)] text-[var(--ink-primary)]",
    border: "border-[var(--border-strong)] hover:border-[var(--rail-bg)]",
  },
] as const;

const CAPABILITIES = [
  {
    title: "Automatic FEFO batch lock",
    description:
      "Expired stock is blocked at checkout. Every bill automatically pulls from the earliest valid expiry batch first.",
    icon: ShieldCheck,
  },
  {
    title: "Split CGST & SGST invoices",
    description:
      "Taxable value, slab-wise GST splits, and amount in words are calculated automatically for clean A4 printing.",
    icon: Receipt,
  },
  {
    title: "Immutable stock ledger",
    description:
      "Every purchase receipt, counter sale, and manual adjustment records who changed what and why.",
    icon: ClipboardList,
  },
  {
    title: "Saved delivery profiles",
    description:
      "Customers enter their mobile number and delivery address once during signup for quicker repeat orders.",
    icon: MapPin,
  },
] as const;

export function LandingPage() {
  return (
    <div className="flex min-h-screen w-full flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      {/* Sticky Public Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-5 py-4 sm:px-8 lg:px-10">
          <Link href="/" className="flex items-center gap-3">
            <MedgridLogo className="h-10 w-10 shrink-0" tone="emerald" />
            <span className="text-2xl font-bold tracking-tight text-[var(--ink-primary)]">
              Medgrid
            </span>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-[var(--ink-secondary)] md:flex">
            <a href="#workspaces" className="transition-colors hover:text-[var(--ink-primary)]">
              Workspaces
            </a>
            <a href="#features" className="transition-colors hover:text-[var(--ink-primary)]">
              Features
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="rounded-lg border border-[var(--border-strong)] bg-white px-4 py-2 text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-muted)]"
            >
              Sign in
            </Link>
            <Link
              href="/login?mode=signup"
              className="hidden rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] sm:inline-flex"
            >
              Create account
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Centered Hero */}
        <section className="border-b border-[var(--border-subtle)] bg-white">
          <div className="mx-auto max-w-5xl px-5 pb-14 pt-16 text-center sm:px-8 sm:pt-24 lg:pb-20">
            <div className="mb-6 flex justify-center">
              <MedgridLogo className="h-16 w-16 sm:h-20 sm:w-20" tone="emerald" />
            </div>

            <h1 className="text-5xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-6xl lg:text-7xl">
              Medgrid
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-[var(--ink-secondary)] sm:text-xl">
              A complete pharmacy storefront, counter billing desk, and expiry-safe stock system built for shoppers and pharmacy teams.
            </p>

            <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href="/login?mode=signup"
                className="w-full rounded-xl bg-[var(--accent-primary)] px-7 py-3.5 text-base font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] sm:w-auto"
              >
                Create customer account
              </Link>
              <Link
                href="/login"
                className="w-full rounded-xl border border-[var(--border-strong)] bg-white px-7 py-3.5 text-base font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-muted)] sm:w-auto"
              >
                Sign in to portal
              </Link>
            </div>
          </div>

          {/* Editorial Pharmacy Showcase */}
          <div className="mx-auto max-w-6xl px-5 pb-16 sm:px-8 lg:pb-24">
            <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-muted)]">
              <img
                src="/images/medgrid-hero.jpg"
                alt="Minimalist Medgrid pharmacy counter and organized apothecary shelving in morning light"
                className="aspect-[16/9] w-full object-cover object-center sm:aspect-[16/7]"
              />
            </div>

            <div className="mt-8 grid grid-cols-1 gap-6 border-t border-[var(--border-subtle)] pt-8 text-left sm:grid-cols-3 sm:gap-10">
              <div>
                <p className="text-sm font-semibold text-[var(--ink-primary)]">
                  Expiry-checked stock
                </p>
                <p className="mt-1 text-sm leading-relaxed text-[var(--ink-secondary)]">
                  Expired batches are blocked automatically so only valid stock can be dispensed.
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold text-[var(--ink-primary)]">
                  Split GST invoicing
                </p>
                <p className="mt-1 text-sm leading-relaxed text-[var(--ink-secondary)]">
                  CGST and SGST are calculated per slab and formatted cleanly for A4 printing.
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold text-[var(--ink-primary)]">
                  Saved delivery profiles
                </p>
                <p className="mt-1 text-sm leading-relaxed text-[var(--ink-secondary)]">
                  Customers save their phone and address once for faster repeat medicine orders.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Three Balanced Workspaces */}
        <section id="workspaces" className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-10 lg:py-24">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-4xl">
              Three workspaces, one system
            </h2>
            <p className="mt-3 text-base text-[var(--ink-secondary)]">
              Every role signs into an interface designed specifically for their work.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
            {WORKSPACES.map((ws) => {
              const Icon = ws.icon;
              return (
                <div
                  key={ws.key}
                  className={`flex flex-col justify-between rounded-2xl border bg-white p-7 transition-colors ${ws.border}`}
                >
                  <div>
                    <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${ws.iconBg}`}>
                      <Icon className="h-6 w-6" />
                    </div>
                    <h3 className="mt-5 text-xl font-bold text-[var(--ink-primary)]">
                      {ws.title}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
                      {ws.description}
                    </p>
                  </div>
                  <Link
                    href={ws.href}
                    className={`mt-6 inline-flex text-sm font-semibold hover:underline ${ws.accent}`}
                  >
                    {ws.cta}
                  </Link>
                </div>
              );
            })}
          </div>
        </section>

        {/* Clean 2x2 Capabilities Grid (Hairline dividers, no nested card soup) */}
        <section id="features" className="border-t border-[var(--border-subtle)] bg-white">
          <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-10 lg:py-24">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-4xl">
                Built around pharmacy safety
              </h2>
              <p className="mt-3 text-base text-[var(--ink-secondary)]">
                Practical controls that prevent expired sales and keep records accurate.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-x-12 gap-y-10 border-t border-[var(--border-subtle)] pt-10 md:grid-cols-2">
              {CAPABILITIES.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="flex items-start gap-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-muted)] text-[var(--accent-primary)]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-[var(--ink-primary)]">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[var(--ink-secondary)]">
                        {item.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Full-Width Closing CTA */}
        <section className="bg-[var(--rail-bg)] text-white">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-5 py-14 text-center sm:px-8 md:flex-row md:text-left lg:px-10">
            <div>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Ready to get started with Medgrid?
              </h2>
              <p className="mt-1.5 text-sm text-[var(--rail-muted)] sm:text-base">
                Create a customer account in under a minute or sign in to your store portal.
              </p>
            </div>
            <div className="flex w-full shrink-0 flex-col gap-3 sm:w-auto sm:flex-row">
              <Link
                href="/login?mode=signup"
                className="rounded-xl bg-[var(--accent-primary)] px-6 py-3 text-center text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)]"
              >
                Create account
              </Link>
              <Link
                href="/login"
                className="rounded-xl border border-white/25 px-6 py-3 text-center text-sm font-semibold text-white transition-colors hover:bg-white/10"
              >
                Sign in
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Clean Footer */}
      <footer className="border-t border-[var(--border-subtle)] bg-white">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-3 px-5 py-6 text-xs text-[var(--ink-secondary)] sm:flex-row sm:px-8 lg:px-10">
          <div className="flex items-center gap-2">
            <MedgridLogo className="h-6 w-6" tone="emerald" />
            <span className="text-sm font-bold text-[var(--ink-primary)]">Medgrid</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              Open 8:00 AM to 10:30 PM IST
            </span>
            <span>GST Tax Invoices</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
