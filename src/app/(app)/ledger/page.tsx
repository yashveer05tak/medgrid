"use client";

import React, { useEffect, useState } from "react";
import { Button, Input, PageHeader, Panel, Select } from "@/components/ui/primitives";
import { formatDateIN } from "@/lib/dates";

interface MovementRow {
  id: string;
  createdAt: string;
  medicineName: string;
  batchNo: string;
  deltaQty: number;
  sourceType: string;
  reason: string;
  actorName: string;
}

interface MedicineOpt {
  id: string;
  name: string;
  strength: string;
}

interface BatchOpt {
  id: string;
  batchNo: string;
  expiryDate: string;
  onHandQty: number;
}

export default function LedgerPage() {
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [medicines, setMedicines] = useState<MedicineOpt[]>([]);
  const [batches, setBatches] = useState<BatchOpt[]>([]);
  const [medId, setMedId] = useState("");
  const [batchId, setBatchId] = useState("");
  const [deltaQty, setDeltaQty] = useState(-1);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function loadMovements() {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/adjustments");
      if (!res.ok) {
        setLoadError("Could not load stock movements. Please retry.");
        return;
      }
      const data = await res.json();
      setMovements(data.movements ?? []);
    } catch {
      setLoadError("Network error while loading stock movements.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMovements();
    fetch("/api/medicines?pageSize=100")
      .then(async (r) => {
        if (!r.ok) throw new Error("Failed");
        return r.json();
      })
      .then((d) => {
        const items = d.items ?? [];
        setMedicines(items);
        if (items[0]) setMedId(items[0].id);
      })
      .catch(() => {
        setError("Could not load medicines list for adjustments.");
      });
  }, []);

  useEffect(() => {
    if (!medId) return;
    fetch(`/api/medicines/${medId}/batches`)
      .then(async (r) => {
        if (!r.ok) throw new Error("Failed");
        return r.json();
      })
      .then((d) => {
        const rows = d.batches ?? [];
        setBatches(rows);
        setBatchId(rows[0]?.id ?? "");
      })
      .catch(() => {
        setBatches([]);
        setBatchId("");
      });
  }, [medId]);

  async function handleAdjust(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    if (!Number.isInteger(deltaQty) || deltaQty === 0) {
      setError("Delta quantity must be a non-zero whole number.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/adjustments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ batchId, deltaQty, reason }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Failed to record adjustment");
        return;
      }
      setReason("");
      setSuccessMsg("Stock adjustment recorded.");
      loadMovements();
      const bRes = await fetch(`/api/medicines/${medId}/batches`);
      if (bRes.ok) {
        const bData = await bRes.json();
        setBatches(bData.batches ?? []);
      }
    } catch {
      setError("Network error while recording adjustment.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Stock Movement Ledger & Adjustments"
        description="Immutable audit trail of all purchases, sales, and administrator stock adjustments."
      />

      <Panel className="mb-6 p-5">
        <h2 className="mb-3 text-sm font-semibold text-[var(--ink-primary)]">
          Record Stock Adjustment (Admin)
        </h2>
        <form onSubmit={handleAdjust} className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
          <div className="sm:col-span-3">
            <label htmlFor="adj-med" className="mb-1 block text-xs text-[var(--ink-secondary)]">Medicine</label>
            <Select id="adj-med" value={medId} onChange={(e) => setMedId(e.target.value)}>
              {medicines.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.strength})
                </option>
              ))}
            </Select>
          </div>
          <div className="sm:col-span-3">
            <label htmlFor="adj-batch" className="mb-1 block text-xs text-[var(--ink-secondary)]">Batch</label>
            <Select id="adj-batch" value={batchId} onChange={(e) => setBatchId(e.target.value)} required>
              {batches.length === 0 ? <option value="">No batches</option> : null}
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.batchNo} (Exp {b.expiryDate}, Qty: {b.onHandQty})
                </option>
              ))}
            </Select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="adj-delta" className="mb-1 block text-xs text-[var(--ink-secondary)]">Delta Qty (+/-)</label>
            <Input
              id="adj-delta"
              type="number"
              required
              value={deltaQty}
              onChange={(e) => {
                const n = e.target.valueAsNumber;
                setDeltaQty(Number.isFinite(n) ? Math.trunc(n) : 0);
              }}
              className="tabular-nums"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="adj-reason" className="mb-1 block text-xs text-[var(--ink-secondary)]">Reason</label>
            <Input
              id="adj-reason"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Expired write-off / Breakage"
            />
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={submitting || !batchId} className="w-full">
              {submitting ? "Saving..." : "Record Adjustment"}
            </Button>
          </div>
          {error ? (
            <p role="alert" className="sm:col-span-12 text-xs font-medium text-red-700">{error}</p>
          ) : successMsg ? (
            <p role="status" className="sm:col-span-12 text-xs font-medium text-emerald-700">{successMsg}</p>
          ) : null}
        </form>
      </Panel>

      {loadError ? (
        <div
          role="alert"
          className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800"
        >
          <span>{loadError}</span>
          <Button type="button" variant="secondary" onClick={loadMovements}>
            Retry
          </Button>
        </div>
      ) : null}

      <Panel className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-muted)] text-xs text-[var(--ink-secondary)]">
              <tr>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Medicine</th>
                <th className="px-4 py-3 font-medium">Batch</th>
                <th className="px-4 py-3 font-medium">Source</th>
                <th className="px-4 py-3 text-right font-medium">Delta</th>
                <th className="px-4 py-3 font-medium">Reason</th>
                <th className="px-4 py-3 font-medium">Actor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-xs text-[var(--ink-secondary)]">
                    Loading stock movements...
                  </td>
                </tr>
              ) : movements.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-xs text-[var(--ink-secondary)]">
                    No stock movements recorded yet.
                  </td>
                </tr>
              ) : (
              movements.map((m) => (
                <tr key={m.id} className="hover:bg-[var(--bg-canvas)]">
                  <td className="tabular-nums px-4 py-2.5 text-xs text-[var(--ink-secondary)]">
                    {formatDateIN(m.createdAt)}
                  </td>
                  <td className="px-4 py-2.5 font-medium">{m.medicineName}</td>
                  <td className="tabular-nums px-4 py-2.5 text-xs">{m.batchNo}</td>
                  <td className="px-4 py-2.5 text-xs capitalize text-[var(--ink-secondary)]">
                    {m.sourceType.replace(/_/g, " ")}
                  </td>
                  <td
                    className={`tabular-nums px-4 py-2.5 text-right font-semibold ${
                      m.deltaQty > 0 ? "text-emerald-700" : "text-red-700"
                    }`}
                  >
                    {m.deltaQty > 0 ? `+${m.deltaQty}` : m.deltaQty}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-[var(--ink-secondary)]">{m.reason}</td>
                  <td className="px-4 py-2.5 text-xs text-[var(--ink-secondary)]">{m.actorName}</td>
                </tr>
              )))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
