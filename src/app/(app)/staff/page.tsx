import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  ExternalLink,
  Pill,
  Receipt,
  ShieldCheck,
  ShoppingBag,
} from "lucide-react";
import { db } from "@/db";
import { getSessionUser } from "@/lib/auth";
import { formatDateIN } from "@/lib/dates";
import { getDashboardSummary } from "@/services/reports";
import { MetricTile, PageHeader, Panel, StatusBadge } from "@/components/ui/primitives";

export const dynamic = "force-dynamic";

export default async function StaffWorkbenchPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role === "customer") redirect("/");

  // FR-23: Non-admin summary excludes financial revenue totals
  const summary = await getDashboardSummary(db, user.role);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Counter Desk"
        description={`${user.name}, shift date ${formatDateIN(summary.today)} (IST). Dispensing, FEFO batch lookup, and GST billing.`}
        actions={
          <>
            <Link
              href="/billing"
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--staff-accent)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--staff-accent-hover)]"
            >
              <ShoppingBag className="h-4 w-4" />
              Open POS Billing
            </Link>
            <Link
              href="/inventory"
              className="inline-flex items-center gap-2 rounded-lg border border-sky-200 bg-white px-3.5 py-2 text-sm font-medium text-sky-900 transition-colors hover:bg-sky-50"
            >
              <Pill className="h-4 w-4" />
              Check Stock
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-white px-3.5 py-2 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-muted)]"
            >
              <ExternalLink className="h-4 w-4" />
              Customer Storefront
            </Link>
          </>
        }
      />

      {/* Shift KPI Tiles — Operational only, zero revenue leakage */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          tone="blue"
          label="My Bills Today"
          value={summary.todayInvoiceCount}
          hint="Invoices issued on your counter shift"
          icon={<Receipt className="h-4 w-4 text-[var(--staff-accent)]" />}
        />
        <MetricTile
          tone="default"
          label="Active Medicines"
          value={summary.activeMedicines}
          hint="Available for FEFO dispensing"
          icon={<ShieldCheck className="h-4 w-4 text-[var(--ink-secondary)]" />}
        />
        <MetricTile
          tone={summary.alertCounts.expired > 0 ? "red" : summary.alertCounts.nearExpiry > 0 ? "amber" : "default"}
          label="Expired / Near Expiry"
          value={`${summary.alertCounts.expired} / ${summary.alertCounts.nearExpiry}`}
          hint="Blocked or due within warning window"
          icon={<AlertTriangle className="h-4 w-4 text-amber-700" />}
        />
        <MetricTile
          tone={summary.alertCounts.lowStock > 0 ? "amber" : "default"}
          label="Low Stock Items"
          value={summary.alertCounts.lowStock}
          hint="Flag for admin purchase reorder"
          icon={<Pill className="h-4 w-4 text-[var(--ink-secondary)]" />}
        />
      </div>

      {/* Main Split: Expiry Safety + Recent Counter Bills */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <Panel className="overflow-hidden border-sky-200/70 xl:col-span-7">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-sky-50/50 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-700" />
              <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
                Counter Expiry Watchlist (Do Not Dispense Expired)
              </h2>
            </div>
            <Link
              href="/alerts"
              className="text-xs font-semibold text-[var(--staff-accent)] hover:underline"
            >
              Full alert list
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Counter expiry watchlist</caption>
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-muted)] text-xs text-[var(--ink-secondary)]">
                <tr>
                  <th className="px-5 py-2.5 font-medium">Medicine &amp; Batch</th>
                  <th className="px-5 py-2.5 font-medium">Expiry Date</th>
                  <th className="px-5 py-2.5 text-right font-medium">Units</th>
                  <th className="px-5 py-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {[...summary.recentAlerts.expired, ...summary.recentAlerts.nearExpiry]
                  .slice(0, 8)
                  .map((b) => (
                    <tr key={b.batchId} className="hover:bg-sky-50/40">
                      <td className="px-5 py-3">
                        <Link
                          href={`/inventory/${b.medicineId}`}
                          className="font-medium text-[var(--ink-primary)] hover:underline"
                        >
                          {b.medicineName}
                        </Link>
                        <p className="font-mono text-xs text-[var(--ink-muted)]">
                          Batch {b.batchNo}
                        </p>
                      </td>
                      <td className="tabular-nums px-5 py-3 text-xs text-[var(--ink-secondary)]">
                        {formatDateIN(b.expiryDate)}
                      </td>
                      <td className="tabular-nums px-5 py-3 text-right font-semibold">
                        {b.onHandQty}
                      </td>
                      <td className="px-5 py-3">
                        <StatusBadge tone={b.status === "expired" ? "danger" : "warning"}>
                          {b.status === "expired" ? "Expired" : "Near Expiry"}
                        </StatusBadge>
                      </td>
                    </tr>
                  ))}
                {summary.recentAlerts.expired.length === 0 &&
                summary.recentAlerts.nearExpiry.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-10 text-center text-xs text-[var(--ink-secondary)]">
                      All active batches on shelf are healthy.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel className="overflow-hidden border-sky-200/70 xl:col-span-5">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-sky-50/50 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Receipt className="h-4 w-4 text-[var(--staff-accent)]" />
              <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
                Recent Counter Invoices
              </h2>
            </div>
            <Link
              href="/invoices"
              className="text-xs font-semibold text-[var(--staff-accent)] hover:underline"
            >
              All bills
            </Link>
          </div>
          <div className="divide-y divide-[var(--border-subtle)]">
            {summary.recentInvoices.map((inv) => (
              <Link
                key={inv.id}
                href={`/invoices/${inv.id}`}
                className="flex items-center justify-between px-5 py-3 transition-colors hover:bg-sky-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--staff-accent)]"
              >
                <div className="min-w-0 pr-3">
                  <p className="font-mono truncate text-xs font-semibold text-[var(--staff-accent)]">
                    {inv.invoiceNo}
                  </p>
                  <p className="truncate text-sm text-[var(--ink-primary)]">
                    {inv.customerName}
                  </p>
                </div>
                <div className="text-right">
                  <p className="tabular-nums text-xs text-[var(--ink-muted)]">
                    {formatDateIN(inv.invoiceDate)}
                  </p>
                  <span className="text-xs font-medium text-[var(--staff-accent)]">
                    View bill
                  </span>
                </div>
              </Link>
            ))}
            {summary.recentInvoices.length === 0 ? (
              <p className="px-5 py-10 text-center text-xs text-[var(--ink-secondary)]">
                No bills issued on this shift yet. Start one from POS Billing.
              </p>
            ) : null}
          </div>
        </Panel>
      </div>
    </div>
  );
}
