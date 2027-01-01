"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { Button, Input, PageHeader, Panel, Select } from "@/components/ui/primitives";
import { safeRandomId } from "@/lib/id";
import { todayIST } from "@/lib/dates";
import { rupeesToPaise } from "@/lib/money";

interface SupplierOption {
  id: string;
  name: string;
  active: boolean;
}

interface MedicineOption {
  id: string;
  name: string;
  strength: string;
}

interface LineDraft {
  medicineId: string;
  batchNo: string;
  expiryDate: string;
  qty: number;
  costRupees: string;
  salePriceRupees: string;
}

export default function NewPurchasePage() {
  const router = useRouter();
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [medicines, setMedicines] = useState<MedicineOption[]>([]);
  const [supplierId, setSupplierId] = useState("");
  const [receiptRef, setReceiptRef] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(() => todayIST());
  const [requestRef, setRequestRef] = useState(() => safeRandomId());
  const [lines, setLines] = useState<LineDraft[]>([
    {
      medicineId: "",
      batchNo: "",
      expiryDate: "",
      qty: 10,
      costRupees: "40.00",
      salePriceRupees: "55.00",
    },
  ]);
  const [loadingOpts, setLoadingOpts] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadOptions = React.useCallback(() => {
    setLoadingOpts(true);
    setLoadError(null);
    Promise.all([
      fetch("/api/suppliers").then(async (r) => {
        if (!r.ok) throw new Error("Suppliers fetch failed");
        return r.json();
      }),
      fetch("/api/medicines?pageSize=100").then(async (r) => {
        if (!r.ok) throw new Error("Medicines fetch failed");
        return r.json();
      }),
    ])
      .then(([supData, medData]) => {
        const activeSups = (supData.suppliers ?? []).filter((s: SupplierOption) => s.active);
        setSuppliers(activeSups);
        if (activeSups[0]) setSupplierId((prev) => prev || activeSups[0].id);

        const meds = medData.items ?? [];
        setMedicines(meds);
        if (meds[0]) {
          setLines((prev) =>
            prev.map((l, idx) => (idx === 0 && !l.medicineId ? { ...l, medicineId: meds[0].id } : l))
          );
        }
      })
      .catch(() => setLoadError("Could not load suppliers or medicines. Please retry."))
      .finally(() => setLoadingOpts(false));
  }, []);

  useEffect(() => {
    loadOptions();
  }, [loadOptions]);

  function addLine() {
    setLines((prev) => [
      ...prev,
      {
        medicineId: medicines[0]?.id ?? "",
        batchNo: "",
        expiryDate: "",
        qty: 10,
        costRupees: "40.00",
        salePriceRupees: "55.00",
      },
    ]);
  }

  function updateLine(idx: number, patch: Partial<LineDraft>) {
    setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  }

  function removeLine(idx: number) {
    setLines((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      for (const l of lines) {
        const qty = Number(l.qty);
        const cost = Number(l.costRupees);
        const sale = Number(l.salePriceRupees);
        if (!Number.isInteger(qty) || qty < 1) {
          setError("Every line item quantity must be a whole number of at least 1.");
          return;
        }
        if (!Number.isFinite(cost) || cost < 0 || !Number.isFinite(sale) || sale < 0) {
          setError("Cost and sale prices must be valid non-negative amounts.");
          return;
        }
      }
      const payload = {
        supplierId,
        receiptRef,
        requestRef,
        purchaseDate,
        items: lines.map((l) => ({
          medicineId: l.medicineId,
          batchNo: l.batchNo,
          expiryDate: l.expiryDate,
          qty: Number(l.qty),
          costPaise: rupeesToPaise(Number(l.costRupees)),
          salePricePaise: rupeesToPaise(Number(l.salePriceRupees)),
        })),
      };
      const res = await fetch("/api/purchases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Failed to confirm purchase receipt");
        return;
      }
      setRequestRef(safeRandomId());
      router.push("/purchases");
      router.refresh();
    } catch {
      setError("Network error while recording purchase.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Record Purchase Receipt"
        description="Creates or tops up batches atomically with idempotent confirmation."
      />

      {loadError ? (
        <div
          role="alert"
          className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800"
        >
          <span>{loadError}</span>
          <Button type="button" variant="secondary" onClick={loadOptions}>
            Retry
          </Button>
        </div>
      ) : null}

      <Panel className="p-6">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="po-supplier" className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]">
                Supplier
              </label>
              <Select id="po-supplier" value={supplierId} onChange={(e) => setSupplierId(e.target.value)} required disabled={loadingOpts || suppliers.length === 0}>
                {suppliers.length === 0 ? (
                  <option value="">{loadingOpts ? "Loading suppliers..." : "No active suppliers"}</option>
                ) : null}
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label htmlFor="po-ref" className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]">
                Supplier Receipt Ref
              </label>
              <Input
                id="po-ref"
                required
                value={receiptRef}
                onChange={(e) => setReceiptRef(e.target.value)}
                placeholder="e.g. INV-2026-901"
              />
            </div>
            <div>
              <label htmlFor="po-date" className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]">
                Purchase Date
              </label>
              <Input
                id="po-date"
                type="date"
                required
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="tabular-nums"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[var(--ink-primary)]">Line Items</h2>
              <Button type="button" variant="secondary" onClick={addLine}>
                <Plus className="h-4 w-4" />
                Add Line
              </Button>
            </div>

            {lines.map((line, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 sm:grid-cols-12 sm:items-end"
              >
                <div className="sm:col-span-3">
                  <label htmlFor={`po-med-${idx}`} className="mb-1 block text-xs text-[var(--ink-secondary)]">Medicine</label>
                  <Select
                    id={`po-med-${idx}`}
                    value={line.medicineId}
                    onChange={(e) => updateLine(idx, { medicineId: e.target.value })}
                    required
                    disabled={loadingOpts || medicines.length === 0}
                  >
                    {medicines.length === 0 ? (
                      <option value="">{loadingOpts ? "Loading medicines..." : "No medicines available"}</option>
                    ) : null}
                    {medicines.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.strength})
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor={`po-batch-${idx}`} className="mb-1 block text-xs text-[var(--ink-secondary)]">Batch No</label>
                  <Input
                    id={`po-batch-${idx}`}
                    required
                    value={line.batchNo}
                    onChange={(e) => updateLine(idx, { batchNo: e.target.value })}
                    placeholder="B-101"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor={`po-exp-${idx}`} className="mb-1 block text-xs text-[var(--ink-secondary)]">Expiry Date</label>
                  <Input
                    id={`po-exp-${idx}`}
                    type="date"
                    required
                    value={line.expiryDate}
                    onChange={(e) => updateLine(idx, { expiryDate: e.target.value })}
                    className="tabular-nums"
                  />
                </div>
                <div className="sm:col-span-1">
                  <label htmlFor={`po-qty-${idx}`} className="mb-1 block text-xs text-[var(--ink-secondary)]">Qty</label>
                  <Input
                    id={`po-qty-${idx}`}
                    type="number"
                    min={1}
                    required
                    value={line.qty}
                    onChange={(e) => {
                      const n = e.target.valueAsNumber;
                      updateLine(idx, { qty: Number.isFinite(n) ? Math.max(1, Math.floor(n)) : 1 });
                    }}
                    className="tabular-nums"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor={`po-cost-${idx}`} className="mb-1 block text-xs text-[var(--ink-secondary)]">Cost (₹)</label>
                  <Input
                    id={`po-cost-${idx}`}
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={line.costRupees}
                    onChange={(e) => updateLine(idx, { costRupees: e.target.value })}
                    className="tabular-nums"
                  />
                </div>
                <div className="sm:col-span-1">
                  <label htmlFor={`po-sale-${idx}`} className="mb-1 block text-xs text-[var(--ink-secondary)]">Sale (₹)</label>
                  <Input
                    id={`po-sale-${idx}`}
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={line.salePriceRupees}
                    onChange={(e) => updateLine(idx, { salePriceRupees: e.target.value })}
                    className="tabular-nums"
                  />
                </div>
                <div className="flex justify-end sm:col-span-1">
                  <button
                    type="button"
                    disabled={lines.length <= 1}
                    onClick={() => removeLine(idx)}
                    className="cursor-pointer rounded p-2 text-[var(--ink-muted)] hover:bg-red-50 hover:text-red-700 disabled:opacity-30"
                    aria-label={`Remove line ${idx + 1}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {error ? (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
              {error}
            </div>
          ) : null}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => router.push("/purchases")}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Confirming..." : "Confirm Purchase Receipt"}
            </Button>
          </div>
        </form>
      </Panel>
    </div>
  );
}
