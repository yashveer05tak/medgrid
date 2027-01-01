"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  LayoutDashboard,
  Lock,
  Mail,
  MapPin,
  Phone,
  ShoppingBag,
  Stethoscope,
  User,
  UserPlus,
} from "lucide-react";
import { MedgridLogo } from "@/components/brand/MedgridLogo";
import { Button, Input } from "@/components/ui/primitives";

type AuthMode = "signin" | "signup";
type PortalKey = "customer" | "staff" | "admin";

const PORTAL_CARDS = [
  {
    key: "customer" as PortalKey,
    title: "Customer Store",
    subtitle: "Order medicines & GST bills",
    email: "customer@medgrid.in",
    password: "Customer@123",
    icon: ShoppingBag,
    ring: "border-emerald-300 bg-emerald-50/70 hover:bg-emerald-50",
    activeRing: "ring-2 ring-[var(--accent-primary)] border-[var(--accent-primary)]",
    badge: "bg-[var(--accent-primary)] text-white",
    text: "text-emerald-950",
    sub: "text-emerald-800/80",
  },
  {
    key: "staff" as PortalKey,
    title: "Counter Staff",
    subtitle: "POS billing & expiry desk",
    email: "staff@medgrid.in",
    password: "Staff@123",
    icon: Stethoscope,
    ring: "border-sky-300 bg-sky-50/70 hover:bg-sky-50",
    activeRing: "ring-2 ring-[var(--staff-accent)] border-[var(--staff-accent)]",
    badge: "bg-[var(--staff-accent)] text-white",
    text: "text-sky-950",
    sub: "text-sky-800/80",
  },
  {
    key: "admin" as PortalKey,
    title: "Store Admin",
    subtitle: "Revenue, ledger & suppliers",
    email: "admin@medgrid.in",
    password: "Admin@123",
    icon: LayoutDashboard,
    ring: "border-stone-300 bg-stone-100/80 hover:bg-stone-100",
    activeRing: "ring-2 ring-[var(--rail-bg)] border-[var(--rail-bg)]",
    badge: "bg-[var(--rail-bg)] text-white",
    text: "text-stone-950",
    sub: "text-stone-600",
  },
] as const;

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<AuthMode>("signin");
  const [selectedPortal, setSelectedPortal] = useState<PortalKey>("customer");

  // Sign-in state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Customer Sign-up state
  const [fullName, setFullName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [phone, setPhone] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [pincode, setPincode] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const modeParam = searchParams.get("mode");
    const portalParam = searchParams.get("portal");
    if (modeParam === "signup") {
      setMode("signup");
    } else if (portalParam === "customer" || portalParam === "staff" || portalParam === "admin") {
      setMode("signin");
      setSelectedPortal(portalParam);
    }
  }, [searchParams]);

  function fillDemo(portal: (typeof PORTAL_CARDS)[number]) {
    setMode("signin");
    setSelectedPortal(portal.key);
    setEmail(portal.email);
    setPassword(portal.password);
    setError(null);
  }

  function redirectForRole(role?: string) {
    if (role === "admin") return "/admin";
    if (role === "staff") return "/staff";
    return "/";
  }

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Invalid email or password");
        return;
      }
      router.push(redirectForRole(data.user?.role));
      router.refresh();
    } catch {
      setError("Unable to reach server. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: fullName,
          email: signupEmail,
          password: signupPassword,
          phone,
          addressLine,
          city,
          state: stateName,
          pincode,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Please check all required registration fields.");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Unable to reach server. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const activeAccent =
    mode === "signup" || selectedPortal === "customer"
      ? "bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)]"
      : selectedPortal === "staff"
        ? "bg-[var(--staff-accent)] hover:bg-[var(--staff-accent-hover)]"
        : "bg-[var(--rail-bg)] hover:bg-[var(--rail-surface)]";

  return (
    <div className="flex min-h-screen w-full flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      {/* Minimal Balanced Top Bar */}
      <header className="w-full border-b border-[var(--border-subtle)] bg-white">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Medgrid
          </Link>
          <span className="text-xs text-[var(--ink-muted)]">
            Customer, Staff &amp; Admin Access
          </span>
        </div>
      </header>

      {/* Symmetrical Centered Full-Screen Auth Area */}
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-10 sm:px-8 sm:py-14">
        <div className="w-full max-w-3xl">
          {/* Large Centered Brand Identity */}
          <div className="mb-8 text-center">
            <div className="mb-4 flex justify-center">
              <MedgridLogo className="h-16 w-16 sm:h-[72px] sm:w-[72px]" tone="emerald" />
            </div>
            <h1 className="text-4xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-5xl">
              Medgrid
            </h1>
            <p className="mx-auto mt-2.5 max-w-xl text-base text-[var(--ink-secondary)] sm:text-lg">
              {mode === "signin"
                ? "Sign in to your pharmacy storefront, counter desk, or admin console."
                : "Create your customer account with delivery details for faster medicine orders."}
            </p>
          </div>

          {/* Centered Mode Switch */}
          <div className="mb-7 flex justify-center">
            <div
              role="group"
              aria-label="Account access mode"
              className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-white p-1.5 shadow-sm"
            >
              <button
                type="button"
                aria-pressed={mode === "signin"}
                onClick={() => {
                  setMode("signin");
                  setError(null);
                }}
                className={`cursor-pointer rounded-lg px-6 py-2.5 text-sm font-semibold transition-colors ${
                  mode === "signin"
                    ? "bg-[var(--rail-bg)] text-white"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                aria-pressed={mode === "signup"}
                onClick={() => {
                  setMode("signup");
                  setError(null);
                }}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-6 py-2.5 text-sm font-semibold transition-colors ${
                  mode === "signup"
                    ? "bg-[var(--accent-primary)] text-white"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                <UserPlus className="h-4 w-4" />
                Create account
              </button>
            </div>
          </div>

          {mode === "signin" ? (
            <div className="space-y-6">
              {/* Balanced 3-Column Portal Quick-Fill Cards */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                {PORTAL_CARDS.map((portal) => {
                  const Icon = portal.icon;
                  const active = selectedPortal === portal.key;
                  return (
                    <button
                      key={portal.key}
                      type="button"
                      onClick={() => fillDemo(portal)}
                      className={`flex cursor-pointer flex-col items-center rounded-xl border p-5 text-center transition-colors ${portal.ring} ${
                        active ? portal.activeRing : ""
                      }`}
                    >
                      <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${portal.badge}`}>
                        <Icon className="h-5 w-5" />
                      </span>
                      <p className={`mt-3 text-base font-bold ${portal.text}`}>{portal.title}</p>
                      <p className={`mt-1 text-xs ${portal.sub}`}>{portal.subtitle}</p>
                    </button>
                  );
                })}
              </div>

              {/* Generous Spacious Sign-In Card */}
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-white p-7 shadow-sm sm:p-10">
                <form onSubmit={handleSignIn} className="space-y-5">
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="signin-email"
                        className="mb-2 block text-sm font-medium text-[var(--ink-secondary)]"
                      >
                        Email address
                      </label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
                        <Input
                          id="signin-email"
                          name="email"
                          type="email"
                          required
                          spellCheck={false}
                          autoComplete="username"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="name@medgrid.in"
                          className="py-3 pl-10 text-base"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="signin-password"
                        className="mb-2 block text-sm font-medium text-[var(--ink-secondary)]"
                      >
                        Password
                      </label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
                        <Input
                          id="signin-password"
                          name="password"
                          type={showPassword ? "text" : "password"}
                          required
                          autoComplete="current-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter your password"
                          className="py-3 pl-10 pr-11 text-base"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? "Hide password" : "Show password"}
                          className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer rounded p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  {error ? (
                    <div
                      role="alert"
                      className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
                    >
                      {error}
                    </div>
                  ) : null}

                  <Button
                    type="submit"
                    disabled={loading}
                    className={`w-full py-3.5 text-base font-semibold text-white ${activeAccent}`}
                  >
                    {loading
                      ? "Signing in..."
                      : selectedPortal === "staff"
                        ? "Sign in to Counter Desk"
                        : selectedPortal === "admin"
                          ? "Sign in to Admin Console"
                          : "Sign in to Storefront"}
                  </Button>
                </form>

                <p className="mt-6 text-center text-sm text-[var(--ink-secondary)]">
                  New customer at Medgrid?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setMode("signup");
                      setError(null);
                    }}
                    className="cursor-pointer font-semibold text-[var(--accent-primary)] hover:underline"
                  >
                    Create a customer account
                  </button>
                </p>
              </div>
            </div>
          ) : (
            /* Spacious Customer Registration Form */
            <div className="rounded-2xl border border-emerald-200/80 bg-white p-7 shadow-sm sm:p-10">
              <form onSubmit={handleSignUp} className="space-y-5">
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="full-name"
                      className="mb-2 block text-sm font-medium text-[var(--ink-secondary)]"
                    >
                      Full name
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
                      <Input
                        id="full-name"
                        name="name"
                        type="text"
                        required
                        autoComplete="name"
                        enterKeyHint="next"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. Rohan Sharma"
                        className="py-3 pl-10 text-base"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="signup-phone"
                      className="mb-2 block text-sm font-medium text-[var(--ink-secondary)]"
                    >
                      Mobile number
                    </label>
                    <div className="relative">
                      <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
                      <Input
                        id="signup-phone"
                        name="tel"
                        type="tel"
                        required
                        autoComplete="tel"
                        inputMode="tel"
                        enterKeyHint="next"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98765 43210"
                        className="py-3 pl-10 text-base"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="signup-email"
                      className="mb-2 block text-sm font-medium text-[var(--ink-secondary)]"
                    >
                      Email address
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
                      <Input
                        id="signup-email"
                        name="email"
                        type="email"
                        required
                        spellCheck={false}
                        autoComplete="email"
                        enterKeyHint="next"
                        value={signupEmail}
                        onChange={(e) => setSignupEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="py-3 pl-10 text-base"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="new-password"
                      className="mb-2 block text-sm font-medium text-[var(--ink-secondary)]"
                    >
                      Password (min 8 characters)
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
                      <Input
                        id="new-password"
                        name="new-password"
                        type={showSignupPassword ? "text" : "password"}
                        required
                        minLength={8}
                        autoComplete="new-password"
                        enterKeyHint="next"
                        value={signupPassword}
                        onChange={(e) => setSignupPassword(e.target.value)}
                        placeholder="At least 8 characters"
                        className="py-3 pl-10 pr-11 text-base"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSignupPassword((prev) => !prev)}
                        aria-label={showSignupPassword ? "Hide password" : "Show password"}
                        className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer rounded p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                      >
                        {showSignupPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="street-address"
                    className="mb-2 block text-sm font-medium text-[var(--ink-secondary)]"
                  >
                    Delivery address
                  </label>
                  <div className="relative">
                    <MapPin className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[var(--ink-muted)]" />
                    <textarea
                      id="street-address"
                      name="street-address"
                      required
                      rows={2}
                      autoComplete="street-address"
                      value={addressLine}
                      onChange={(e) => setAddressLine(e.target.value)}
                      placeholder="House or flat number, street, landmark"
                      className="w-full rounded-lg border border-[var(--border-strong)] bg-white py-3 pl-10 pr-3.5 text-base text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus-visible:border-[var(--accent-primary)] focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]/25 focus-visible:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="address-city"
                      className="mb-2 block text-sm font-medium text-[var(--ink-secondary)]"
                    >
                      City
                    </label>
                    <Input
                      id="address-city"
                      name="address-level2"
                      type="text"
                      required
                      autoComplete="address-level2"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="e.g. Pune"
                      className="py-3 text-base"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="address-state"
                      className="mb-2 block text-sm font-medium text-[var(--ink-secondary)]"
                    >
                      State
                    </label>
                    <Input
                      id="address-state"
                      name="address-level1"
                      type="text"
                      required
                      autoComplete="address-level1"
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      placeholder="e.g. Maharashtra"
                      className="py-3 text-base"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="postal-code"
                      className="mb-2 block text-sm font-medium text-[var(--ink-secondary)]"
                    >
                      PIN code
                    </label>
                    <Input
                      id="postal-code"
                      name="postal-code"
                      type="text"
                      required
                      inputMode="numeric"
                      pattern="\d{6}"
                      title="Enter a 6-digit PIN code"
                      maxLength={6}
                      autoComplete="postal-code"
                      enterKeyHint="done"
                      value={pincode}
                      onChange={(e) => setPincode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      placeholder="6-digit PIN"
                      className="py-3 text-base"
                    />
                  </div>
                </div>

                {error ? (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
                  >
                    {error}
                  </div>
                ) : null}

                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-[var(--accent-primary)] py-3.5 text-base font-semibold text-white hover:bg-[var(--accent-hover)]"
                >
                  <UserPlus className="h-4 w-4" />
                  {loading ? "Creating account..." : "Create customer account & shop"}
                </Button>
              </form>

              <p className="mt-6 text-center text-sm text-[var(--ink-secondary)]">
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode("signin");
                    setError(null);
                  }}
                  className="cursor-pointer font-semibold text-[var(--accent-primary)] hover:underline"
                >
                  Sign in here
                </button>
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] text-sm text-[var(--ink-secondary)]">
          Loading Medgrid sign in...
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
