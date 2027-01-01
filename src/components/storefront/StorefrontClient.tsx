"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Minus,
  Pill,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  X,
} from "lucide-react";
import {
  CatalogMedicine,
  fetchCatalog,
  getCachedCatalogSync,
  invalidateCatalogCache,
} from "@/lib/catalog-client";
import { safeRandomId } from "@/lib/id";
import { allocateFEFO } from "@/lib/fefo";
import { computeInvoiceTotals, formatINR } from "@/lib/money";
import { formatDateIN } from "@/lib/dates";
import { Button, Input } from "@/components/ui/primitives";

interface BagLine {
  medicineId: string;
  medicineName: string;
  strength: string;
  unit: string;
  gstRate: number;
  batchId: string;
  batchNo: string;
  expiryDate: string;
  maxQty: number;
  qty: number;
  unitPricePaise: number;
}

export function StorefrontClient({
  initialCatalog,
  customerDefaultName,
  customerPhone,
  customerAddress,
}: {
  initialCatalog: CatalogMedicine[];
  customerDefaultName: string;
  customerPhone?: string;
  customerAddress?: string;
}) {
  const router = useRouter();
  const [catalog, setCatalog] = useState<CatalogMedicine[]>(
    () => getCachedCatalogSync()?.items ?? initialCatalog
  );
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [bagOpen, setBagOpen] = useState(false);
  const [bag, setBag] = useState<BagLine[]>([]);
  const [customerName, setCustomerName] = useState(customerDefaultName || "Walk-in Customer");
  const [requestRef, setRequestRef] = useState(() => safeRandomId());
  const toastTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addedToast, setAddedToast] = useState<string | null>(null);

  useEffect(() => {
    setCatalog(initialCatalog);
  }, [initialCatalog]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!bagOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setBagOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [bagOpen]);

  const categories = useMemo(() => {
    const set = new Set(catalog.map((m) => m.category));
    return ["All", ...Array.from(set).sort()];
  }, [catalog]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.filter((m) => {
      if (category !== "All" && m.category !== category) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.manufacturer.toLowerCase().includes(q) ||
        m.strength.toLowerCase().includes(q)
      );
    });
  }, [catalog, query, category]);

  const qtyByMedicine = useMemo(() => {
    const map = new Map<string, number>();
    for (const line of bag) {
      map.set(line.medicineId, (map.get(line.medicineId) ?? 0) + line.qty);
    }
    return map;
  }, [bag]);

  const totalBagCount = useMemo(
    () => bag.reduce((sum, l) => sum + l.qty, 0),
    [bag]
  );

  const usedByBatch = useMemo(() => {
    const map = new Map<string, number>();
    for (const line of bag) {
      map.set(line.batchId, (map.get(line.batchId) ?? 0) + line.qty);
    }
    return map;
  }, [bag]);

  function addOne(med: CatalogMedicine) {
    setError(null);
    const availableBatches = med.batches
      .map((b) => ({
        ...b,
        onHandQty: b.onHandQty - (usedByBatch.get(b.id) ?? 0),
      }))
      .filter((b) => b.onHandQty > 0);

    const fefo = allocateFEFO(availableBatches, 1);
    if (fefo.shortfallQty > 0 || fefo.allocations.length === 0) {
      setError(`No more valid stock available for ${med.name}.`);
      return;
    }

    const alloc = fefo.allocations[0];
    const orig = med.batches.find((b) => b.id === alloc.batchId)!;

    setBag((prev) => {
      const idx = prev.findIndex((l) => l.batchId === alloc.batchId);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + 1 };
        return next;
      }
      return [
        ...prev,
        {
          medicineId: med.id,
          medicineName: med.name,
          strength: med.strength,
          unit: med.unit,
          gstRate: med.gstRate,
          batchId: alloc.batchId,
          batchNo: alloc.batchNo,
          expiryDate: alloc.expiryDate,
          maxQty: orig.onHandQty,
          qty: 1,
          unitPricePaise: alloc.unitPricePaise,
        },
      ];
    });

    setAddedToast(`${med.name} added to bag`);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setAddedToast(null), 1800);
  }

  function updateQty(batchId: string, nextQty: number) {
    if (nextQty <= 0) {
      setBag((prev) => prev.filter((l) => l.batchId !== batchId));
      return;
    }
    setBag((prev) =>
      prev.map((l) =>
        l.batchId === batchId ? { ...l, qty: Math.min(l.maxQty, nextQty) } : l
      )
    );
  }

  const totals = useMemo(
    () =>
      computeInvoiceTotals(
        bag.map((l) => ({
          qty: l.qty,
          unitPricePaise: l.unitPricePaise,
          gstRate: l.gstRate,
        })),
        0
      ),
    [bag]
  );

  async function placeOrder() {
    if (bag.length === 0) return;
    setPlacing(true);
    setError(null);
    try {
      const res = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestRef,
          customerName: customerName.trim() || "Walk-in Customer",
          discountPercent: 0,
          items: bag.map((l) => ({
            medicineId: l.medicineId,
            batchId: l.batchId,
            qty: l.qty,
          })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Could not complete order.");
        try {
          const snap = await fetchCatalog(true);
          setCatalog(snap.items);
        } catch {
          // Keep original server error visible
        }
        return;
      }
      invalidateCatalogCache();
      setRequestRef(safeRandomId());
      setBag([]);
      setBagOpen(false);
      router.push(`/invoices/${data.invoice.id}`);
    } catch {
      setError("Network error while placing order. Please try again.");
    } finally {
      setPlacing(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Real Storefront Hero + Search Bar */}
      <section className="rounded-xl border border-[var(--rail-border)] bg-[var(--rail-bg)] px-6 py-10 text-white md:px-10 md:py-12">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Medicines in stock, ready for instant billing.
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[var(--rail-muted)] sm:text-base">
            Browse verified batches with live availability, automatic earliest-expiry selection, and printable GST bills.
          </p>

          <div className="relative mt-6 max-w-xl">
            <Search className="pointer-events-none absolute left-4 top-3.5 h-5 w-5 text-[var(--accent-primary)]" />
            <input
              type="text"
              aria-label="Search medicines"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search medicines by name, strength, category, or brand..."
              className="w-full rounded-lg border border-white/20 bg-white py-3 pl-12 pr-4 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] shadow-sm focus-visible:border-emerald-300 focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--rail-bg)] focus-visible:outline-none"
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-emerald-100/85">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-300" />
              Expired batches automatically blocked
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Pill className="h-4 w-4 text-emerald-300" />
              {catalog.filter((m) => m.saleableQty > 0).length} medicines available today
            </span>
          </div>
        </div>
      </section>

      {/* Category Filter Strip + Floating Bag Trigger */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              aria-pressed={category === cat}
              onClick={() => setCategory(cat)}
              className={`shrink-0 cursor-pointer rounded-full border px-4 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]/40 ${
                category === cat
                  ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white"
                  : "border-[var(--border-subtle)] bg-white text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setBagOpen(true)}
          className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-white px-4 py-2 text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-primary)] hover:bg-[var(--accent-soft)]/50"
        >
          <ShoppingBag className="h-4 w-4 text-[var(--accent-primary)]" />
          <span>My Bag</span>
          <span className="tabular-nums rounded-full bg-[var(--accent-primary)] px-2 py-0.5 text-xs font-bold text-white">
            {totalBagCount}
          </span>
        </button>
      </div>

      {/* Product Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-white px-6 py-16 text-center">
          <p className="text-base font-semibold text-[var(--ink-primary)]">
            {query.trim()
              ? `No medicines match “${query}”`
              : category !== "All"
                ? `No medicines in ${category}`
                : "No medicines available right now"}
          </p>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            Try searching another name or clear your category filter.
          </p>
          <Button
            variant="secondary"
            className="mt-4"
            onClick={() => {
              setQuery("");
              setCategory("All");
            }}
          >
            Show all medicines
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((med) => {
            const inBag = qtyByMedicine.get(med.id) ?? 0;
            const outOfStock = med.saleableQty <= 0;
            const remaining = Math.max(0, med.saleableQty - inBag);
            return (
              <article
                key={med.id}
                className="flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-white p-5 transition-colors hover:border-[var(--border-strong)]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-full bg-[var(--bg-muted)] px-2.5 py-0.5 text-xs font-medium text-[var(--ink-secondary)]">
                      {med.category}
                    </span>
                    <span
                      className={`text-xs font-semibold ${
                        outOfStock
                          ? "text-red-700"
                          : med.saleableQty <= med.reorderLevel
                            ? "text-amber-700"
                            : "text-[var(--accent-primary)]"
                      }`}
                    >
                      {outOfStock ? "Out of stock" : `${med.saleableQty} in stock`}
                    </span>
                  </div>

                  <h2 className="mt-3 text-base font-bold text-[var(--ink-primary)]">
                    {med.name}
                  </h2>
                  <p className="text-xs text-[var(--ink-secondary)]">
                    {med.strength}, {med.unit}
                  </p>
                  <p className="mt-1 text-xs text-[var(--ink-muted)]">
                    {med.manufacturer}
                  </p>

                  <div className="tabular-nums mt-2.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-[var(--ink-muted)]">
                    {med.minExpiry ? (
                      <span>Nearest expiry: {formatDateIN(med.minExpiry)}</span>
                    ) : null}
                    <span>GST {med.gstRate}%</span>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3.5">
                  <div>
                    <p className="tabular-nums text-lg font-bold text-[var(--ink-primary)]">
                      {med.minSalePricePaise != null ? formatINR(med.minSalePricePaise) : "Unavailable"}
                    </p>
                    {med.minSalePricePaise != null ? (
                      <p className="text-xs text-[var(--ink-muted)]">excl. GST</p>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    disabled={outOfStock || remaining <= 0}
                    onClick={() => addOne(med)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:bg-stone-200 disabled:text-stone-500"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {inBag > 0 ? `Add (${inBag})` : "Add to Bag"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Subtle Added Toast */}
      {addedToast ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-5 z-40 max-w-[calc(100vw-6rem)] truncate rounded-lg bg-[var(--rail-bg)] px-4 py-2.5 text-xs font-medium text-white shadow-lg"
        >
          {addedToast}
        </div>
      ) : null}

      {/* Slide-out Shopping Bag Drawer */}
      {bagOpen ? (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/40"
          onClick={() => setBagOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Shopping Bag"
        >
          <div
            className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
              <div>
                <h2 className="text-base font-bold text-[var(--ink-primary)]">
                  Your Medicine Bag
                </h2>
                <p className="text-xs text-[var(--ink-secondary)]">
                  {totalBagCount} item{totalBagCount === 1 ? "" : "s"}, automatic earliest-expiry selection
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBagOpen(false)}
                aria-label="Close bag"
                className="cursor-pointer rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {bag.length === 0 ? (
                <div className="py-16 text-center">
                  <ShoppingBag className="mx-auto h-10 w-10 text-[var(--ink-muted)]/50" />
                  <p className="mt-3 text-sm font-semibold text-[var(--ink-primary)]">
                    Your bag is empty
                  </p>
                  <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                    Add medicines from the store to generate your GST bill.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {bag.map((line, i) => (
                    <div
                      key={line.batchId}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                            {line.medicineName}
                          </p>
                          <p className="text-xs text-[var(--ink-secondary)]">
                            {line.strength}, Batch{" "}
                            <span className="font-mono">{line.batchNo}</span>
                          </p>
                          <p className="tabular-nums text-xs text-[var(--ink-muted)]">
                            Exp {formatDateIN(line.expiryDate)}, GST {line.gstRate}%
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => updateQty(line.batchId, 0)}
                          aria-label={`Remove ${line.medicineName} (batch ${line.batchNo})`}
                          className="cursor-pointer rounded p-1 text-[var(--ink-muted)] hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="mt-3 flex items-center justify-between">
                        <div className="inline-flex items-center rounded-lg border border-[var(--border-strong)] bg-white">
                          <button
                            type="button"
                            aria-label={`Decrease quantity of ${line.medicineName}`}
                            onClick={() => updateQty(line.batchId, line.qty - 1)}
                            className="cursor-pointer px-2 py-1 text-[var(--ink-secondary)] hover:bg-[var(--bg-muted)]"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="tabular-nums w-8 text-center text-xs font-semibold">
                            {line.qty}
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase quantity of ${line.medicineName}`}
                            disabled={line.qty >= line.maxQty}
                            onClick={() => updateQty(line.batchId, line.qty + 1)}
                            className="cursor-pointer px-2 py-1 text-[var(--ink-secondary)] hover:bg-[var(--bg-muted)] disabled:opacity-40"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <p className="tabular-nums text-sm font-bold text-[var(--ink-primary)]">
                          {formatINR(totals.lines[i]?.lineTotalPaise ?? 0)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="border-t border-[var(--border-subtle)] bg-white p-5">
              {customerPhone || customerAddress ? (
                <div className="mb-3 rounded-lg border border-emerald-200/80 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-950">
                  <p className="font-semibold">Delivery details</p>
                  {customerAddress ? (
                    <p className="mt-0.5 text-emerald-900/85">{customerAddress}</p>
                  ) : null}
                  {customerPhone ? (
                    <p className="mt-0.5 tabular-nums text-emerald-900/85">Phone: {customerPhone}</p>
                  ) : null}
                </div>
              ) : null}
              <div className="mb-3">
                <label
                  htmlFor="bag-bill-name"
                  className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
                >
                  Bill Name
                </label>
                <Input
                  id="bag-bill-name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Enter customer name"
                />
              </div>

              {error ? (
                <p className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                  {error}
                </p>
              ) : null}

              <div className="space-y-1 text-xs text-[var(--ink-secondary)]">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{formatINR(totals.subtotalPaise)}</span>
                </div>
                <div className="flex justify-between">
                  <span>CGST + SGST</span>
                  <span className="tabular-nums">
                    {formatINR(totals.cgstPaise)} + {formatINR(totals.sgstPaise)}
                  </span>
                </div>
                <div className="mt-1 flex justify-between border-t border-[var(--border-subtle)] pt-2 text-base font-bold text-[var(--ink-primary)]">
                  <span>Total Payable</span>
                  <span className="tabular-nums">{formatINR(totals.totalPaise)}</span>
                </div>
              </div>

              <Button
                type="button"
                disabled={bag.length === 0 || placing}
                onClick={placeOrder}
                className="mt-4 w-full py-2.5"
              >
                <CheckCircle2 className="h-4 w-4" />
                {placing ? "Placing Order..." : "Place Order & View GST Bill"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
