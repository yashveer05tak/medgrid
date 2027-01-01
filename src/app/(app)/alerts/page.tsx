"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Button, PageHeader, Panel, StatusBadge } from "@/components/ui/primitives";

interface AlertBatch {
  batchId: string;
  batchNo: string;
  expiryDate: string;
  onHandQty: number;
  medicineId: string;
  medicineName: string;
  category: string;
  strength: string;
}

interface LowStockItem {
  medicineId: string;
  medicineName: string;
  category: string;
  strength: string;
  unit: string;
  reorderLevel: number;
  onHandQty: number;
  saleableQty: number;
}

interface AlertsPayload {
  today: string;
  warningDays: number;
  expired: AlertBatch[];
  nearExpiry: AlertBatch[];
  lowStock: LowStockItem[];
}

export default function AlertsPage() {
  const [data, setData] = useState<AlertsPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"expired" | "near_expiry" | "low_stock">("expired");

  const loadAlerts = React.useCallback(() => {
    setError(null);
    fetch("/api/alerts")
      .then(async (r) => {
        if (!r.ok) {
          throw new Error("Could not load expiry and stock alerts.");
        }
        return r.json();
      })
      .then(setData)
      .catch(() => setError("Could not load expiry and stock alerts. Please retry."));
  }, []);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  return (
    <div>
      <PageHeader
        title="Inventory & Expiry Alerts"
        description={
          data
            ? `As of ${data.today} (IST). Flagging batches expiring within ${data.warningDays} days.`
            : error
              ? "Alert data unavailable."
              : "Loading alert rules..."
        }
      />

      {error ? (
        <div
          role="alert"
          className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800"
        >
          <span>{error}</span>
          <Button type="button" variant="secondary" onClick={loadAlerts}>
            Retry
          </Button>
        </div>
      ) : null}

      <div role="tablist" aria-label="Alert categories" className="mb-4 flex flex-wrap gap-2">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "expired"}
          onClick={() => setTab("expired")}
          className={`cursor-pointer rounded-lg border px-3.5 py-2 text-sm font-medium ${
            tab === "expired"
              ? "border-red-300 bg-red-50 text-red-900"
              : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]"
          }`}
        >
          Expired ({data?.expired.length ?? 0})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "near_expiry"}
          onClick={() => setTab("near_expiry")}
          className={`cursor-pointer rounded-lg border px-3.5 py-2 text-sm font-medium ${
            tab === "near_expiry"
              ? "border-amber-300 bg-amber-50 text-amber-900"
              : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]"
          }`}
        >
          Near Expiry ({data?.nearExpiry.length ?? 0})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "low_stock"}
          onClick={() => setTab("low_stock")}
          className={`cursor-pointer rounded-lg border px-3.5 py-2 text-sm font-medium ${
            tab === "low_stock"
              ? "border-emerald-300 bg-emerald-50 text-emerald-900"
              : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]"
          }`}
        >
          Low Stock ({data?.lowStock.length ?? 0})
        </button>
      </div>

      <Panel className="overflow-hidden">
        {!data && !error ? (
          <p className="p-6 text-center text-xs text-[var(--ink-secondary)]">Loading alerts...</p>
        ) : !data ? (
          <p className="p-6 text-center text-xs text-[var(--ink-secondary)]">No alert data to display.</p>
        ) : tab === "low_stock" ? (
          <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-muted)] text-xs text-[var(--ink-secondary)]">
              <tr>
                <th className="px-4 py-3 font-medium">Medicine</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 text-right font-medium">On-Hand</th>
                <th className="px-4 py-3 text-right font-medium">Saleable</th>
                <th className="px-4 py-3 text-right font-medium">Reorder Level</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {data.lowStock.map((item) => (
                <tr key={item.medicineId} className="hover:bg-[var(--bg-canvas)]">
                  <td className="px-4 py-3 font-medium">
                    <Link href={`/inventory/${item.medicineId}`} className="hover:underline">
                      {item.medicineName} ({item.strength})
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-xs text-[var(--ink-secondary)]">{item.category}</td>
                  <td className="tabular-nums px-4 py-3 text-right text-xs">{item.onHandQty}</td>
                  <td className="tabular-nums px-4 py-3 text-right font-semibold text-amber-800">
                    {item.saleableQty}
                  </td>
                  <td className="tabular-nums px-4 py-3 text-right text-xs">{item.reorderLevel}</td>
                </tr>
              ))}
              {data.lowStock.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-xs text-[var(--ink-secondary)]">
                    No low-stock medicines.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-muted)] text-xs text-[var(--ink-secondary)]">
              <tr>
                <th className="px-4 py-3 font-medium">Medicine</th>
                <th className="px-4 py-3 font-medium">Batch No</th>
                <th className="px-4 py-3 font-medium">Expiry Date</th>
                <th className="px-4 py-3 text-right font-medium">On-Hand Qty</th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {(tab === "expired" ? data.expired : data.nearExpiry).map((b) => (
                <tr key={b.batchId} className="hover:bg-[var(--bg-canvas)]">
                  <td className="px-4 py-3 font-medium">
                    <Link href={`/inventory/${b.medicineId}`} className="hover:underline">
                      {b.medicineName} ({b.strength})
                    </Link>
                  </td>
                  <td className="tabular-nums px-4 py-3 text-xs">{b.batchNo}</td>
                  <td className="tabular-nums px-4 py-3 text-xs">{b.expiryDate}</td>
                  <td className="tabular-nums px-4 py-3 text-right font-semibold">{b.onHandQty}</td>
                  <td className="px-4 py-3">
                    <StatusBadge tone={tab === "expired" ? "danger" : "warning"}>
                      {tab === "expired" ? "Expired (Blocked)" : "Near Expiry"}
                    </StatusBadge>
                  </td>
                </tr>
              ))}
              {(tab === "expired" ? data.expired : data.nearExpiry).length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-xs text-[var(--ink-secondary)]">
                    No batches in this category.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
