"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Minus, Plus, Search, Trash2, Zap } from "lucide-react";
import {
  CatalogBatch,
  CatalogMedicine,
  fetchCatalog,
  getCachedCatalogSync,
  invalidateCatalogCache,
} from "@/lib/catalog-client";
import { safeRandomId } from "@/lib/id";
import { allocateFEFO } from "@/lib/fefo";
import { computeInvoiceTotals, formatINR } from "@/lib/money";
import { Button, Input, Kbd, PageHeader, Panel, Select, StatusBadge } from "@/components/ui/primitives";

interface CartLine {
  medicineId: string;
  medicineName: string;
  strength: string;
  gstRate: number;
  batchId: string;
  batchNo: string;
  expiryDate: string;
  maxQty: number;
  qty: number;
  unitPricePaise: number;
}

export default function BillingPage() {
  const router = useRouter();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [catalog, setCatalog] = useState<CatalogMedicine[]>(
    () => getCachedCatalogSync()?.items ?? []
  );
  const [loadingCatalog, setLoadingCatalog] = useState(() => !getCachedCatalogSync());
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");

  const [selectedMedId, setSelectedMedId] = useState<string | null>(null);
  const [reqQty, setReqQty] = useState(1);
  const [manualBatchId, setManualBatchId] = useState<string>("");

  const [cart, setCart] = useState<CartLine[]>([]);
  const [customerName, setCustomerName] = useState("Walk-in Customer");
  const [discountPercent, setDiscountPercent] = useState(0);
  const [requestRef, setRequestRef] = useState(() => safeRandomId());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reloadCatalog = React.useCallback((force = false) => {
    setLoadingCatalog(true);
    setCatalogError(null);
    fetchCatalog(force)
      .then((snap) => {
        setCatalog(snap.items);
        setSelectedMedId((prev) => prev ?? snap.items[0]?.id ?? null);
      })
      .catch(() => {
        setCatalogError("Could not load medicine catalog. Please retry.");
      })
      .finally(() => setLoadingCatalog(false));
  }, []);

  useEffect(() => {
    reloadCatalog(false);
  }, [reloadCatalog]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "F2") {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const categories = useMemo(() => {
    const set = new Set(catalog.map((m) => m.category));
    return ["All", ...Array.from(set).sort()];
  }, [catalog]);

  // 0ms client-side instant filter
  const filteredMeds = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog
      .filter((m) => {
        if (categoryFilter !== "All" && m.category !== categoryFilter) return false;
        if (!q) return true;
        return (
          m.name.toLowerCase().includes(q) ||
          m.category.toLowerCase().includes(q) ||
          m.manufacturer.toLowerCase().includes(q) ||
          m.strength.toLowerCase().includes(q)
        );
      })
      .slice(0, 24);
  }, [catalog, query, categoryFilter]);

  const selectedMed = useMemo(
    () => catalog.find((m) => m.id === selectedMedId) ?? filteredMeds[0] ?? null,
    [catalog, selectedMedId, filteredMeds]
  );

  const medBatches: CatalogBatch[] = useMemo(() => selectedMed?.batches ?? [], [selectedMed]);

  const cartUsedByBatch = useMemo(() => {
    const map = new Map<string, number>();
    for (const line of cart) {
      map.set(line.batchId, (map.get(line.batchId) ?? 0) + line.qty);
    }
    return map;
  }, [cart]);

  const availableBatches = useMemo(() => {
    return medBatches
      .map((b) => ({
        ...b,
        remainingQty: b.onHandQty - (cartUsedByBatch.get(b.id) ?? 0),
      }))
      .filter((b) => b.remainingQty > 0);
  }, [medBatches, cartUsedByBatch]);

  // Live FEFO preview so counter staff sees which batch(es) get picked before adding
  const liveFefoPreview = useMemo(() => {
    if (!selectedMed || manualBatchId) return null;
    return allocateFEFO(
      availableBatches.map((b) => ({ ...b, onHandQty: b.remainingQty })),
      reqQty
    );
  }, [selectedMed, manualBatchId, availableBatches, reqQty]);

  function addMedicineToCart(med: CatalogMedicine, qtyToAdd: number, batchOverrideId = "") {
    setError(null);
    const valid = med.batches.filter((b) => b.onHandQty > 0);
    if (valid.length === 0) {
      setError(`No valid non-expired stock available for ${med.name}.`);
      return;
    }

    const avail = valid
      .map((b) => ({
        ...b,
        onHandQty: b.onHandQty - (cartUsedByBatch.get(b.id) ?? 0),
      }))
      .filter((b) => b.onHandQty > 0);

    if (batchOverrideId) {
      const chosen = avail.find((b) => b.id === batchOverrideId);
      if (!chosen || chosen.onHandQty < qtyToAdd) {
        setError("Selected batch does not have enough remaining quantity.");
        return;
      }
      mergeCartLine({
        medicineId: med.id,
        medicineName: med.name,
        strength: med.strength,
        gstRate: med.gstRate,
        batchId: chosen.id,
        batchNo: chosen.batchNo,
        expiryDate: chosen.expiryDate,
        maxQty: chosen.onHandQty + (cartUsedByBatch.get(chosen.id) ?? 0),
        qty: qtyToAdd,
        unitPricePaise: chosen.salePricePaise,
      });
      return;
    }

    const fefo = allocateFEFO(avail, qtyToAdd);
    if (fefo.shortfallQty > 0) {
      setError(
        `Only ${fefo.allocatedQty} valid units available for ${med.name} (requested ${qtyToAdd}).`
      );
      return;
    }

    for (const alloc of fefo.allocations) {
      const orig = valid.find((b) => b.id === alloc.batchId)!;
      mergeCartLine({
        medicineId: med.id,
        medicineName: med.name,
        strength: med.strength,
        gstRate: med.gstRate,
        batchId: alloc.batchId,
        batchNo: alloc.batchNo,
        expiryDate: alloc.expiryDate,
        maxQty: orig.onHandQty,
        qty: alloc.qty,
        unitPricePaise: alloc.unitPricePaise,
      });
    }
  }

  function mergeCartLine(incoming: CartLine) {
    setCart((prev) => {
      const idx = prev.findIndex((l) => l.batchId === incoming.batchId);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + incoming.qty };
        return next;
      }
      return [...prev, incoming];
    });
  }

  function updateLineQty(batchId: string, qty: number) {
    setCart((prev) =>
      prev.map((l) =>
        l.batchId === batchId ? { ...l, qty: Math.max(1, Math.min(l.maxQty, qty)) } : l
      )
    );
  }

  function removeLine(batchId: string) {
    setCart((prev) => prev.filter((l) => l.batchId !== batchId));
  }

  const previewTotals = useMemo(
    () =>
      computeInvoiceTotals(
        cart.map((c) => ({
          qty: c.qty,
          unitPricePaise: c.unitPricePaise,
          gstRate: c.gstRate,
        })),
        discountPercent
      ),
    [cart, discountPercent]
  );

  async function handleConfirmSale() {
    if (cart.length === 0) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestRef,
          customerName,
          discountPercent,
          items: cart.map((c) => ({
            medicineId: c.medicineId,
            batchId: c.batchId,
            qty: c.qty,
          })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Could not confirm sale invoice");
        try {
          const refreshed = await fetchCatalog(true);
          setCatalog(refreshed.items);
        } catch {
          // Keep original server error visible
        }
        return;
      }
      invalidateCatalogCache();
      setRequestRef(safeRandomId());
      router.push(`/invoices/${data.invoice.id}`);
    } catch {
      setError("Network error while confirming invoice. Retry safely using same request.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Counter POS & GST Billing"
        description="Instant catalog lookup with automatic FEFO batch allocation. Expired batches are blocked."
        actions={
          <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--ink-secondary)]">
            <span className="inline-flex items-center gap-1.5"><Kbd>F2</Kbd> Search</span>
            <span className="inline-flex items-center gap-1.5"><Kbd>Enter</Kbd> Quick-add top match</span>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Instant Catalog Search & Batch Allocation */}
        <div className="space-y-4 lg:col-span-5">
          <Panel className="p-4">
            <div className="flex items-center justify-between gap-2 pb-2">
              <label htmlFor="med-search" className="text-xs font-semibold text-[var(--ink-primary)]">
                Find Medicine
              </label>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)]">
                <Zap className="h-3 w-3" /> Instant search
              </span>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--ink-muted)]" />
              <Input
                ref={searchInputRef}
                id="med-search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && filteredMeds[0]) {
                    e.preventDefault();
                    setSelectedMedId(filteredMeds[0].id);
                    addMedicineToCart(filteredMeds[0], 1, "");
                  }
                }}
                placeholder="Type medicine name, strength, or manufacturer..."
                className="pl-9"
              />
            </div>

            <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-1">
              {categories.slice(0, 7).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`shrink-0 cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                    categoryFilter === cat
                      ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-hover)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="mt-2.5 max-h-64 divide-y divide-[var(--border-subtle)] overflow-y-auto rounded-lg border border-[var(--border-subtle)]">
              {loadingCatalog ? (
                <p className="p-4 text-center text-xs text-[var(--ink-secondary)]">
                  Loading active catalog...
                </p>
              ) : catalogError ? (
                <div className="space-y-2 p-4 text-center text-xs text-red-800">
                  <p>{catalogError}</p>
                  <Button type="button" variant="secondary" onClick={() => reloadCatalog(true)}>
                    Retry
                  </Button>
                </div>
              ) : filteredMeds.length === 0 ? (
                <p className="p-4 text-center text-xs text-[var(--ink-secondary)]">
                  No matching active medicines.
                </p>
              ) : (
                filteredMeds.map((med) => {
                  const isSelected = selectedMed?.id === med.id;
                  return (
                    <div
                      key={med.id}
                      className={`flex items-center justify-between gap-2 px-3 py-2 text-sm transition-colors ${
                        isSelected ? "bg-[var(--accent-soft)]/70" : "hover:bg-[var(--bg-canvas)]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedMedId(med.id);
                          setReqQty(1);
                          setManualBatchId("");
                          setError(null);
                        }}
                        className="min-w-0 flex-1 cursor-pointer text-left"
                      >
                        <p className="truncate font-semibold text-[var(--ink-primary)]">
                          {med.name}{" "}
                          <span className="font-normal text-xs text-[var(--ink-secondary)]">
                            {med.strength}
                          </span>
                        </p>
                        <p className="tabular-nums text-xs text-[var(--ink-secondary)]">
                          {med.category}, GST {med.gstRate}%,{" "}
                          {med.minSalePricePaise != null ? formatINR(med.minSalePricePaise) : "No stock"}
                        </p>
                      </button>

                      <div className="flex shrink-0 items-center gap-2">
                        <StatusBadge tone={med.saleableQty > 0 ? "success" : "danger"}>
                          <span className="tabular-nums">{med.saleableQty}</span>
                        </StatusBadge>
                        {med.saleableQty > 0 ? (
                          <button
                            type="button"
                            aria-label={`Quick add 1 ${med.unit} of ${med.name}`}
                            onClick={() => {
                              setSelectedMedId(med.id);
                              addMedicineToCart(med, 1, "");
                            }}
                            title={`Quick add 1 ${med.unit} of ${med.name}`}
                            className="cursor-pointer rounded-md border border-[var(--border-strong)] bg-white p-1.5 text-[var(--accent-primary)] hover:bg-[var(--accent-primary)] hover:text-white"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </Panel>

          {selectedMed ? (
            <Panel className="p-4">
              <div className="mb-3 flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[var(--ink-primary)]">
                    {selectedMed.name} ({selectedMed.strength})
                  </h2>
                  <p className="text-xs text-[var(--ink-secondary)]">
                    {selectedMed.unit}, {selectedMed.manufacturer}, GST {selectedMed.gstRate}%
                  </p>
                </div>
                <StatusBadge tone={selectedMed.saleableQty > 0 ? "success" : "danger"}>
                  <span className="tabular-nums">{selectedMed.saleableQty} saleable</span>
                </StatusBadge>
              </div>

              <div className="mb-3 grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="pos-qty" className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]">
                    Quantity
                  </label>
                  <Input
                    id="pos-qty"
                    type="number"
                    min={1}
                    max={Math.max(1, selectedMed.saleableQty)}
                    value={reqQty}
                    onChange={(e) => {
                      const n = e.target.valueAsNumber;
                      setReqQty(Number.isFinite(n) ? Math.max(1, Math.floor(n)) : 1);
                    }}
                    className="tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="pos-batch-mode" className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]">
                    Batch Mode
                  </label>
                  <Select
                    id="pos-batch-mode"
                    value={manualBatchId}
                    onChange={(e) => setManualBatchId(e.target.value)}
                  >
                    <option value="">Auto FEFO (Earliest Expiry)</option>
                    {availableBatches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.batchNo} (Exp {b.expiryDate}, {b.remainingQty} left)
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              {liveFefoPreview && liveFefoPreview.allocations.length > 0 ? (
                <div className="mb-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs">
                  <p className="font-medium text-[var(--ink-secondary)]">
                    FEFO batch plan for {reqQty} unit{reqQty === 1 ? "" : "s"}:
                  </p>
                  <ul className="mt-1 space-y-0.5">
                    {liveFefoPreview.allocations.map((a) => (
                      <li key={a.batchId} className="tabular-nums flex justify-between text-[var(--ink-primary)]">
                        <span>
                          <span className="font-mono">{a.batchNo}</span> (Exp {a.expiryDate})
                        </span>
                        <span>
                          × {a.qty} @ {formatINR(a.unitPricePaise)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <Button
                type="button"
                disabled={selectedMed.saleableQty <= 0}
                onClick={() => addMedicineToCart(selectedMed, reqQty, manualBatchId)}
                className="w-full"
              >
                <Plus className="h-4 w-4" />
                Add {reqQty} to Invoice
              </Button>
            </Panel>
          ) : null}
        </div>

        {/* Right: Invoice Draft & Confirmation */}
        <div className="lg:col-span-7">
          <Panel className="p-5">
            <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="pos-customer-name" className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]">
                  Customer / Patient Name
                </label>
                <Input
                  id="pos-customer-name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Walk-in Customer"
                />
              </div>
              <div>
                <label htmlFor="pos-discount" className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]">
                  Invoice Discount (%)
                </label>
                <Input
                  id="pos-discount"
                  type="number"
                  min={0}
                  max={50}
                  step="0.5"
                  value={discountPercent}
                  onChange={(e) => {
                    const n = e.target.valueAsNumber;
                    setDiscountPercent(Number.isFinite(n) ? Math.max(0, Math.min(50, n)) : 0);
                  }}
                  className="tabular-nums"
                />
              </div>
            </div>

            {error ? (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
              >
                {error}
              </div>
            ) : null}

            <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)]">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-muted)] text-xs text-[var(--ink-secondary)]">
                  <tr>
                    <th className="px-3 py-2.5 font-medium">Medicine / Batch</th>
                    <th className="px-3 py-2.5 text-right font-medium">Rate</th>
                    <th className="px-3 py-2.5 text-center font-medium">Qty</th>
                    <th className="px-3 py-2.5 text-right font-medium">GST</th>
                    <th className="px-3 py-2.5 text-right font-medium">Total</th>
                    <th className="px-2 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {cart.map((line, i) => {
                    const computed = previewTotals.lines[i];
                    return (
                      <tr key={line.batchId}>
                        <td className="px-3 py-2.5">
                          <p className="font-semibold text-[var(--ink-primary)]">
                            {line.medicineName}{" "}
                            <span className="font-normal text-xs text-[var(--ink-secondary)]">
                              {line.strength}
                            </span>
                          </p>
                          <p className="tabular-nums text-xs text-[var(--ink-muted)]">
                            <span className="font-mono">{line.batchNo}</span>, Exp {line.expiryDate}
                          </p>
                        </td>
                        <td className="tabular-nums px-3 py-2.5 text-right text-xs">
                          {formatINR(line.unitPricePaise)}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <div className="inline-flex items-center rounded-md border border-[var(--border-strong)] bg-white">
                            <button
                              type="button"
                              onClick={() => updateLineQty(line.batchId, line.qty - 1)}
                              className="cursor-pointer px-1.5 py-1 text-[var(--ink-secondary)] hover:bg-[var(--bg-muted)]"
                              aria-label={`Decrease quantity for ${line.medicineName}`}
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <input
                              type="number"
                              aria-label={`Quantity for ${line.medicineName}`}
                              min={1}
                              max={line.maxQty}
                              value={line.qty}
                              onChange={(e) => {
                                const n = e.target.valueAsNumber;
                                updateLineQty(line.batchId, Number.isFinite(n) ? Math.floor(n) : 1);
                              }}
                              className="tabular-nums w-11 border-x border-[var(--border-subtle)] py-1 text-center text-xs font-medium focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => updateLineQty(line.batchId, line.qty + 1)}
                              className="cursor-pointer px-1.5 py-1 text-[var(--ink-secondary)] hover:bg-[var(--bg-muted)]"
                              aria-label={`Increase quantity for ${line.medicineName}`}
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                        </td>
                        <td className="tabular-nums px-3 py-2.5 text-right text-xs text-[var(--ink-secondary)]">
                          {line.gstRate}%
                        </td>
                        <td className="tabular-nums px-3 py-2.5 text-right font-semibold text-[var(--ink-primary)]">
                          {formatINR(computed?.lineTotalPaise ?? 0)}
                        </td>
                        <td className="px-2 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => removeLine(line.batchId)}
                            className="cursor-pointer rounded p-1 text-[var(--ink-muted)] hover:bg-red-50 hover:text-red-700"
                            aria-label="Remove item"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {cart.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center text-xs text-[var(--ink-secondary)]">
                        Search and add a medicine (or press <Kbd>Enter</Kbd> on top match) to build a GST invoice.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>

            <div className="mt-5 flex flex-col gap-4 border-t border-[var(--border-subtle)] pt-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="space-y-1 text-xs text-[var(--ink-secondary)]">
                <p className="font-medium text-[var(--ink-primary)]">Tax &amp; Stock Guarantee</p>
                <p>GST split evenly into CGST + SGST per item slab.</p>
                <p>Batches lock row-by-row on confirm to prevent overselling.</p>
              </div>

              <div className="w-full space-y-1.5 sm:max-w-xs">
                <div className="flex justify-between text-xs text-[var(--ink-secondary)]">
                  <span>Subtotal (excl. GST)</span>
                  <span className="tabular-nums">{formatINR(previewTotals.subtotalPaise)}</span>
                </div>
                {previewTotals.discountPaise > 0 ? (
                  <div className="flex justify-between text-xs text-[var(--accent-primary)]">
                    <span>Discount ({discountPercent}%)</span>
                    <span className="tabular-nums">-{formatINR(previewTotals.discountPaise)}</span>
                  </div>
                ) : null}
                <div className="flex justify-between text-xs text-[var(--ink-secondary)]">
                  <span>CGST + SGST</span>
                  <span className="tabular-nums">
                    {formatINR(previewTotals.cgstPaise)} + {formatINR(previewTotals.sgstPaise)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-[var(--border-subtle)] pt-2 text-lg font-bold text-[var(--ink-primary)]">
                  <span>Grand Total</span>
                  <span className="tabular-nums">{formatINR(previewTotals.totalPaise)}</span>
                </div>
              </div>
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={cart.length === 0 || submitting}
                onClick={() => setCart([])}
              >
                Clear Cart
              </Button>
              <Button
                type="button"
                disabled={cart.length === 0 || submitting}
                onClick={handleConfirmSale}
              >
                <CheckCircle2 className="h-4 w-4" />
                {submitting ? "Confirming..." : "Confirm & Print GST Invoice"}
              </Button>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
