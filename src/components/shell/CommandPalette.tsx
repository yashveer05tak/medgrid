"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  ClipboardList,
  Package,
  Pill,
  Receipt,
  Search,
  Settings,
  ShoppingBag,
  Truck,
  X,
} from "lucide-react";
import { CatalogMedicine, fetchCatalog, getCachedCatalogSync } from "@/lib/catalog-client";
import { formatINR } from "@/lib/money";
import { Kbd, StatusBadge } from "@/components/ui/primitives";

interface PaletteItem {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  badge?: string;
  kind: "route" | "medicine";
}

const ROUTE_COMMANDS: Array<PaletteItem & { adminOnly?: boolean; staffOrAdminOnly?: boolean }> = [
  { id: "r-store", kind: "route", title: "Shop Medicines (Storefront)", subtitle: "Browse catalog & add medicines to bag", href: "/", badge: "Store" },
  { id: "r-staff", kind: "route", title: "Staff Counter Workbench", subtitle: "Shift desk, expiry alerts & quick billing", href: "/staff", badge: "Staff", staffOrAdminOnly: true },
  { id: "r-pos", kind: "route", title: "Counter POS Billing", subtitle: "Create bill with FEFO batch deduction", href: "/billing", badge: "POS", staffOrAdminOnly: true },
  { id: "r-invoices", kind: "route", title: "Orders & GST Bills", subtitle: "Browse & print GST tax invoices", href: "/invoices" },
  { id: "r-dash", kind: "route", title: "Admin Console", subtitle: "Overview, 7-day trend & expiry horizon", href: "/admin", adminOnly: true },
  { id: "r-inv", kind: "route", title: "Medicines & Stock", subtitle: "Search catalog, add medicines or batches", href: "/inventory", staffOrAdminOnly: true },
  { id: "r-alerts", kind: "route", title: "Stock & Expiry Alerts", subtitle: "Expired, near-expiry & reorder queue", href: "/alerts", staffOrAdminOnly: true },
  { id: "r-pur", kind: "route", title: "Purchase Receipts", subtitle: "Supplier stock-in receipts", href: "/purchases", adminOnly: true },
  { id: "r-purnew", kind: "route", title: "Record New Purchase", subtitle: "Receive supplier batch delivery", href: "/purchases/new", adminOnly: true },
  { id: "r-sup", kind: "route", title: "Suppliers Directory", subtitle: "Manage distributors & GSTINs", href: "/suppliers", adminOnly: true },
  { id: "r-ledger", kind: "route", title: "Stock Ledger", subtitle: "Audit trail of every batch movement", href: "/ledger", adminOnly: true },
  { id: "r-rep", kind: "route", title: "Reports & CSV Exports", subtitle: "Sales, purchases, stock & movements", href: "/reports", adminOnly: true },
  { id: "r-set", kind: "route", title: "Settings & Users", subtitle: "Store GSTIN, warning window & accounts", href: "/settings", adminOnly: true },
];

export function CommandPalette({
  open,
  onClose,
  role,
}: {
  open: boolean;
  onClose: () => void;
  role: "admin" | "staff" | "customer";
}) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [medicines, setMedicines] = useState<CatalogMedicine[]>(
    () => getCachedCatalogSync()?.items ?? []
  );
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
      setQuery("");
      setActiveIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
      fetchCatalog()
        .then((snap) => setMedicines(snap.items))
        .catch(() => {});
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Fallback light-dismiss for browsers without <dialog closedby="any">
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    function handleNativeClose() {
      onClose();
    }
    function handleBackdropClick(e: MouseEvent) {
      if (!dialog || e.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= e.clientY &&
        e.clientY <= rect.top + rect.height &&
        rect.left <= e.clientX &&
        e.clientX <= rect.left + rect.width;
      if (!inside) dialog.close();
    }

    dialog.addEventListener("close", handleNativeClose);
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      dialog.addEventListener("click", handleBackdropClick);
    }
    return () => {
      dialog.removeEventListener("close", handleNativeClose);
      dialog.removeEventListener("click", handleBackdropClick);
    };
  }, [onClose]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const routes = ROUTE_COMMANDS.filter((r) => {
      if (r.adminOnly && role !== "admin") return false;
      if (r.staffOrAdminOnly && role === "customer") return false;
      return true;
    });

    const matchedRoutes = q
      ? routes.filter(
          (r) =>
            r.title.toLowerCase().includes(q) ||
            r.subtitle.toLowerCase().includes(q)
        )
      : routes.slice(0, 6);

    const matchedMeds: PaletteItem[] =
      role === "customer"
        ? []
        : (q
            ? medicines.filter(
                (m) =>
                  m.name.toLowerCase().includes(q) ||
                  m.category.toLowerCase().includes(q) ||
                  m.manufacturer.toLowerCase().includes(q)
              )
            : medicines.slice(0, 5)
          )
            .slice(0, 8)
            .map((m) => ({
              id: `m-${m.id}`,
              kind: "medicine",
              title: `${m.name} (${m.strength})`,
              subtitle: `${m.category}, ${m.saleableQty} sellable, ${
                m.minSalePricePaise != null ? formatINR(m.minSalePricePaise) : "No stock"
              }`,
              href: `/inventory/${m.id}`,
              badge: `GST ${m.gstRate}%`,
            }));

    return [...matchedRoutes, ...matchedMeds];
  }, [query, medicines, role]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  function navigateTo(item: PaletteItem) {
    onClose();
    router.push(item.href);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (results.length ? (prev + 1) % results.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        results.length ? (prev - 1 + results.length) % results.length : 0
      );
    } else if (e.key === "Enter" && results[activeIndex]) {
      e.preventDefault();
      navigateTo(results[activeIndex]);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: "any" } as Record<string, string>)}
      aria-label="Quick command and medicine search"
      className="mx-auto mt-20 w-[calc(100%-2rem)] max-w-xl rounded-xl border border-[var(--border-strong)] bg-white p-0 text-[var(--ink-primary)]"
    >
      <div onKeyDown={handleKeyDown}>
        <div className="flex items-center gap-2.5 border-b border-[var(--border-subtle)] px-4 py-3 focus-within:ring-2 focus-within:ring-inset focus-within:ring-[var(--accent-primary)]/30">
          <Search className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-label="Search screens or medicines"
            aria-expanded="true"
            aria-controls="command-palette-listbox"
            aria-activedescendant={results[activeIndex] ? `cp-opt-${results[activeIndex].id}` : undefined}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a screen or search any medicine..."
            className="w-full bg-transparent text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command search"
            className="cursor-pointer rounded-md p-1 text-[var(--ink-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {results.length === 0 ? (
            <p className="px-3 py-8 text-center text-xs text-[var(--ink-secondary)]">
              No matching command or medicine found.
            </p>
          ) : (
            <ul id="command-palette-listbox" role="listbox" className="space-y-0.5">
              {results.map((item, idx) => {
                const selected = idx === activeIndex;
                return (
                  <li key={item.id} role="none">
                    <button
                      id={`cp-opt-${item.id}`}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => navigateTo(item)}
                      onMouseEnter={() => setActiveIndex(idx)}
                      className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors ${
                        selected
                          ? "bg-[var(--accent-soft)] text-[var(--ink-primary)]"
                          : "hover:bg-[var(--bg-muted)]"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {item.kind === "medicine" ? (
                          <Pill className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
                        ) : item.href === "/billing" ? (
                          <ShoppingBag className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
                        ) : item.href === "/alerts" ? (
                          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                        ) : item.href === "/invoices" ? (
                          <Receipt className="h-4 w-4 shrink-0 text-[var(--clinical-blue)]" />
                        ) : item.href === "/purchases" || item.href === "/purchases/new" ? (
                          <Package className="h-4 w-4 shrink-0 text-[var(--ink-secondary)]" />
                        ) : item.href === "/suppliers" ? (
                          <Truck className="h-4 w-4 shrink-0 text-[var(--ink-secondary)]" />
                        ) : item.href === "/ledger" ? (
                          <ClipboardList className="h-4 w-4 shrink-0 text-[var(--ink-secondary)]" />
                        ) : item.href === "/reports" ? (
                          <BarChart3 className="h-4 w-4 shrink-0 text-[var(--ink-secondary)]" />
                        ) : item.href === "/settings" ? (
                          <Settings className="h-4 w-4 shrink-0 text-[var(--ink-secondary)]" />
                        ) : (
                          <Activity className="h-4 w-4 shrink-0 text-[var(--ink-secondary)]" />
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[var(--ink-primary)]">
                            {item.title}
                          </p>
                          <p className="truncate text-xs text-[var(--ink-secondary)]">
                            {item.subtitle}
                          </p>
                        </div>
                      </div>
                      {item.badge ? (
                        <StatusBadge tone={item.kind === "medicine" ? "info" : "success"}>
                          {item.badge}
                        </StatusBadge>
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2 text-xs text-[var(--ink-secondary)]">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <Kbd>↑</Kbd>
              <Kbd>↓</Kbd> Navigate
            </span>
            <span className="inline-flex items-center gap-1">
              <Kbd>Enter</Kbd> Open
            </span>
          </div>
          <span className="inline-flex items-center gap-1">
            <Kbd>Esc</Kbd> Close
          </span>
        </div>
      </div>
    </dialog>
  );
}
