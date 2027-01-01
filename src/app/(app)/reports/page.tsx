"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, Printer } from "lucide-react";
import { Button, Input, PageHeader, Panel, Select } from "@/components/ui/primitives";
import { formatDateIN } from "@/lib/dates";
import { formatINR } from "@/lib/money";

type ReportType = "sales" | "purchases" | "inventory" | "movements";

export default function ReportsPage() {
  const [type, setType] = useState<ReportType>("sales");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      const res = await fetch(`/api/reports/${type}?${params}`);
      if (!res.ok) {
        setRows([]);
        setError("Could not load report data. Please retry.");
        return;
      }
      const data = await res.json();
      setRows(data.rows ?? []);
    } catch {
      setRows([]);
      setError("Network error while loading report.");
    } finally {
      setLoading(false);
    }
  }, [type, from, to]);

  useEffect(() => {
    load();
  }, [load]);

  async function exportCsv() {
    setError(null);
    const params = new URLSearchParams({ format: "csv" });
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    try {
      const res = await fetch(`/api/reports/${type}?${params}`);
      if (!res.ok) {
        setError("Could not export CSV. Please check your session and retry.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `medgrid-${type}-report.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError("Network error while exporting CSV.");
    }
  }

  return (
    <div>
      <PageHeader
        title="Operational Reports & CSV Export"
        description="Filter store sales, purchases, inventory valuation, and stock movements."
        actions={
          <div className="no-print flex gap-2">
            <Button type="button" variant="secondary" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Print Summary
            </Button>
            <Button type="button" onClick={exportCsv}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
          </div>
        }
      />

      <Panel className="no-print mb-4 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 sm:items-end">
          <div>
            <label htmlFor="rep-type" className="mb-1 block text-xs text-[var(--ink-secondary)]">Report Type</label>
            <Select id="rep-type" value={type} onChange={(e) => setType(e.target.value as ReportType)}>
              <option value="sales">Sales Invoices</option>
              <option value="purchases">Supplier Purchases</option>
              <option value="inventory">Inventory Valuation</option>
              <option value="movements">Stock Movements</option>
            </Select>
          </div>
          <div>
            <label htmlFor="rep-from" className="mb-1 block text-xs text-[var(--ink-secondary)]">From Date</label>
            <Input
              id="rep-from"
              type="date"
              disabled={type === "inventory"}
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="rep-to" className="mb-1 block text-xs text-[var(--ink-secondary)]">To Date</label>
            <Input
              id="rep-to"
              type="date"
              disabled={type === "inventory"}
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="tabular-nums"
            />
          </div>
          <div>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setFrom("");
                setTo("");
              }}
              className="w-full"
            >
              Reset Filters
            </Button>
          </div>
        </div>
      </Panel>

      {error ? (
        <div
          role="alert"
          className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800"
        >
          <span>{error}</span>
          <Button type="button" variant="secondary" onClick={load}>
            Retry
          </Button>
        </div>
      ) : null}

      <Panel className="overflow-hidden">
        <div className="overflow-x-auto">
          {loading ? (
            <p className="p-6 text-center text-xs text-[var(--ink-secondary)]">Loading report...</p>
          ) : rows.length === 0 ? (
            <p className="p-6 text-center text-xs text-[var(--ink-secondary)]">No records for selected filters.</p>
          ) : type === "sales" ? (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-muted)] text-xs text-[var(--ink-secondary)]">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Invoice No</th>
                  <th className="px-4 py-2.5 font-medium">Date</th>
                  <th className="px-4 py-2.5 font-medium">Customer</th>
                  <th className="px-4 py-2.5 text-right font-medium">CGST+SGST</th>
                  <th className="px-4 py-2.5 text-right font-medium">Total</th>
                  <th className="px-4 py-2.5 font-medium">Staff</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {rows.map((r) => (
                  <tr key={String(r.id)} className="hover:bg-[var(--bg-canvas)]">
                    <td className="font-mono tabular-nums px-4 py-2.5 font-medium">{String(r.invoiceNo)}</td>
                    <td className="tabular-nums px-4 py-2.5 text-xs">{formatDateIN(String(r.invoiceDate))}</td>
                    <td className="px-4 py-2.5">{String(r.customerName)}</td>
                    <td className="tabular-nums px-4 py-2.5 text-right text-xs">
                      {formatINR(Number(r.cgstPaise) + Number(r.sgstPaise))}
                    </td>
                    <td className="tabular-nums px-4 py-2.5 text-right font-semibold">
                      {formatINR(Number(r.totalPaise))}
                    </td>
                    <td className="px-4 py-2.5 text-xs">{String(r.createdByName)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : type === "purchases" ? (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-muted)] text-xs text-[var(--ink-secondary)]">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Receipt Ref</th>
                  <th className="px-4 py-2.5 font-medium">Date</th>
                  <th className="px-4 py-2.5 font-medium">Supplier</th>
                  <th className="px-4 py-2.5 text-right font-medium">Tax</th>
                  <th className="px-4 py-2.5 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {rows.map((r) => (
                  <tr key={String(r.id)} className="hover:bg-[var(--bg-canvas)]">
                    <td className="font-mono tabular-nums px-4 py-2.5 font-medium">{String(r.receiptRef)}</td>
                    <td className="tabular-nums px-4 py-2.5 text-xs">{formatDateIN(String(r.purchaseDate))}</td>
                    <td className="px-4 py-2.5">{String(r.supplierName)}</td>
                    <td className="tabular-nums px-4 py-2.5 text-right text-xs">{formatINR(Number(r.taxPaise))}</td>
                    <td className="tabular-nums px-4 py-2.5 text-right font-semibold">{formatINR(Number(r.totalPaise))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : type === "inventory" ? (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-muted)] text-xs text-[var(--ink-secondary)]">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Medicine</th>
                  <th className="px-4 py-2.5 font-medium">Category</th>
                  <th className="px-4 py-2.5 text-right font-medium">On-Hand</th>
                  <th className="px-4 py-2.5 text-right font-medium">Saleable</th>
                  <th className="px-4 py-2.5 text-right font-medium">Cost Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {rows.map((r) => (
                  <tr key={String(r.id)} className="hover:bg-[var(--bg-canvas)]">
                    <td className="px-4 py-2.5 font-medium">{String(r.name)} ({String(r.strength)})</td>
                    <td className="px-4 py-2.5 text-xs">{String(r.category)}</td>
                    <td className="tabular-nums px-4 py-2.5 text-right">{Number(r.onHandQty)}</td>
                    <td className="tabular-nums px-4 py-2.5 text-right font-semibold">{Number(r.saleableQty)}</td>
                    <td className="tabular-nums px-4 py-2.5 text-right">{formatINR(Number(r.stockValuePaise))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-muted)] text-xs text-[var(--ink-secondary)]">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Date</th>
                  <th className="px-4 py-2.5 font-medium">Medicine</th>
                  <th className="px-4 py-2.5 font-medium">Batch</th>
                  <th className="px-4 py-2.5 font-medium">Source</th>
                  <th className="px-4 py-2.5 text-right font-medium">Delta</th>
                  <th className="px-4 py-2.5 font-medium">Actor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {rows.map((r) => (
                  <tr key={String(r.id)} className="hover:bg-[var(--bg-canvas)]">
                    <td className="tabular-nums px-4 py-2.5 text-xs text-[var(--ink-secondary)]">
                      {r.createdAt ? formatDateIN(String(r.createdAt)) : "—"}
                    </td>
                    <td className="px-4 py-2.5 font-medium">{String(r.medicineName)}</td>
                    <td className="tabular-nums px-4 py-2.5 text-xs">{String(r.batchNo)}</td>
                    <td className="px-4 py-2.5 text-xs capitalize">{String(r.sourceType).replace(/_/g, " ")}</td>
                    <td className="tabular-nums px-4 py-2.5 text-right font-semibold">{Number(r.deltaQty)}</td>
                    <td className="px-4 py-2.5 text-xs">{String(r.actorName)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Panel>
    </div>
  );
}
