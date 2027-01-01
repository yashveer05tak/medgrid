import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  ExternalLink,
  IndianRupee,
  PackageCheck,
  PackagePlus,
  Pill,
  Receipt,
  ShoppingBag,
} from "lucide-react";
import { db } from "@/db";
import { getSessionUser } from "@/lib/auth";
import { formatDateIN } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { getDashboardSummary } from "@/services/reports";
import { MetricTile, PageHeader, Panel, StatusBadge } from "@/components/ui/primitives";
import { ExpiryHorizonCard, SevenDayTrendChart } from "@/components/dashboard/DashboardCharts";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/");

  const summary = await getDashboardSummary(db, user.role);
  const totalAttention =
    summary.alertCounts.expired +
    summary.alertCounts.nearExpiry +
    summary.alertCounts.lowStock;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Console"
        description={`${user.name}, store date ${formatDateIN(summary.today)} (IST). ${summary.activeMedicines} active medicines tracked under FEFO.`}
        actions={
          <>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-white px-3.5 py-2 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-muted)]"
            >
              <ExternalLink className="h-4 w-4" />
              View Storefront
            </Link>
            <Link
              href="/billing"
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent-primary)] px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-hover)]"
            >
              <ShoppingBag className="h-4 w-4" />
              Open Counter POS
            </Link>
            <Link
              href="/purchases/new"
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-white px-3.5 py-2 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-muted)]"
            >
              <PackagePlus className="h-4 w-4" />
              Record Purchase
            </Link>
          </>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          tone="emerald"
          label="Today's Sales"
          value={formatINR(summary.financials?.todaySalesPaise ?? 0)}
          hint={`${summary.todayInvoiceCount} bills issued today`}
          icon={<IndianRupee className="h-4 w-4 text-[var(--accent-primary)]" />}
        />
        <MetricTile
          tone="default"
          label="Monthly Revenue"
          value={formatINR(summary.financials?.monthSalesPaise ?? 0)}
          hint={`${summary.financials?.monthInvoiceCount ?? 0} GST invoices this month`}
          icon={<Receipt className="h-4 w-4 text-[var(--clinical-blue)]" />}
        />
        <MetricTile
          tone="default"
          label="Monthly Purchases"
          value={formatINR(summary.financials?.monthPurchasesPaise ?? 0)}
          hint={`${summary.financials?.monthPurchaseCount ?? 0} supplier receipts`}
          icon={<PackageCheck className="h-4 w-4 text-[var(--ink-secondary)]" />}
        />
        <MetricTile
          tone={
            summary.alertCounts.expired > 0
              ? "red"
              : totalAttention > 0
                ? "amber"
                : "default"
          }
          label="Action Queue"
          value={totalAttention}
          hint={`${summary.alertCounts.expired} expired, ${summary.alertCounts.nearExpiry} near expiry, ${summary.alertCounts.lowStock} low`}
          icon={<AlertTriangle className="h-4 w-4 text-amber-700" />}
        />
      </div>

      {/* Bento Analytics Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <SevenDayTrendChart series={summary.dailySeries} isAdmin />
        </div>
        <div className="space-y-6 lg:col-span-5">
          <ExpiryHorizonCard horizon={summary.expiryHorizon} />
        </div>
      </div>

      {/* Operational Queues */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 xl:grid-cols-12">
        <Panel className="overflow-hidden xl:col-span-5">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-700" />
              <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
                Expiry Watchlist
              </h2>
            </div>
            <Link
              href="/alerts"
              className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
            >
              View all
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Expiry watchlist batches</caption>
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-muted)] text-xs text-[var(--ink-secondary)]">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Medicine / Batch</th>
                  <th className="px-4 py-2.5 font-medium">Expiry</th>
                  <th className="px-4 py-2.5 text-right font-medium">Qty</th>
                  <th className="px-4 py-2.5 font-medium">State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {[...summary.recentAlerts.expired, ...summary.recentAlerts.nearExpiry]
                  .slice(0, 6)
                  .map((b) => (
                    <tr key={b.batchId} className="hover:bg-[var(--bg-canvas)]">
                      <td className="px-4 py-2.5">
                        <Link
                          href={`/inventory/${b.medicineId}`}
                          className="font-medium text-[var(--ink-primary)] hover:underline"
                        >
                          {b.medicineName}
                        </Link>
                        <p className="font-mono text-xs text-[var(--ink-muted)]">
                          {b.batchNo}
                        </p>
                      </td>
                      <td className="tabular-nums px-4 py-2.5 text-xs text-[var(--ink-secondary)]">
                        {formatDateIN(b.expiryDate)}
                      </td>
                      <td className="tabular-nums px-4 py-2.5 text-right font-semibold">
                        {b.onHandQty}
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusBadge tone={b.status === "expired" ? "danger" : "warning"}>
                          {b.status === "expired" ? "Expired" : "Near Expiry"}
                        </StatusBadge>
                      </td>
                    </tr>
                  ))}
                {summary.recentAlerts.expired.length === 0 &&
                summary.recentAlerts.nearExpiry.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-xs text-[var(--ink-secondary)]">
                      No expired or near-expiry batches right now.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel className="overflow-hidden xl:col-span-4">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
            <div className="flex items-center gap-2">
              <Pill className="h-4 w-4 text-[var(--accent-primary)]" />
              <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
                Reorder Queue
              </h2>
            </div>
            <Link
              href="/inventory"
              className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
            >
              Catalog
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Low stock reorder queue</caption>
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-muted)] text-xs text-[var(--ink-secondary)]">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Medicine</th>
                  <th className="px-4 py-2.5 text-right font-medium">Saleable</th>
                  <th className="px-4 py-2.5 text-right font-medium">Min</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {summary.recentAlerts.lowStock.map((m) => (
                  <tr key={m.medicineId} className="hover:bg-[var(--bg-canvas)]">
                    <td className="px-4 py-2.5">
                      <Link
                        href={`/inventory/${m.medicineId}`}
                        className="font-medium text-[var(--ink-primary)] hover:underline"
                      >
                        {m.medicineName}
                      </Link>
                      <p className="text-xs text-[var(--ink-muted)]">{m.category}</p>
                    </td>
                    <td className="tabular-nums px-4 py-2.5 text-right font-semibold text-amber-800">
                      {m.saleableQty}
                    </td>
                    <td className="tabular-nums px-4 py-2.5 text-right text-xs text-[var(--ink-secondary)]">
                      {m.reorderLevel}
                    </td>
                  </tr>
                ))}
                {summary.recentAlerts.lowStock.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-4 py-8 text-center text-xs text-[var(--ink-secondary)]">
                      All active medicines are above reorder levels.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel className="overflow-hidden lg:col-span-2 xl:col-span-3">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
            <div className="flex items-center gap-2">
              <Receipt className="h-4 w-4 text-[var(--clinical-blue)]" />
              <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
                Recent Bills
              </h2>
            </div>
            <Link
              href="/invoices"
              className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
            >
              All
            </Link>
          </div>
          <div className="divide-y divide-[var(--border-subtle)]">
            {summary.recentInvoices.map((inv) => (
              <Link
                key={inv.id}
                href={`/invoices/${inv.id}`}
                className="flex items-center justify-between px-4 py-2.5 transition-colors hover:bg-[var(--bg-canvas)]"
              >
                <div className="min-w-0 pr-2">
                  <p className="font-mono truncate text-xs font-semibold text-[var(--accent-primary)]">
                    {inv.invoiceNo}
                  </p>
                  <p className="truncate text-xs text-[var(--ink-secondary)]">
                    {inv.customerName}
                  </p>
                </div>
                <div className="text-right">
                  {inv.totalPaise != null ? (
                    <p className="tabular-nums text-xs font-semibold text-[var(--ink-primary)]">
                      {formatINR(inv.totalPaise)}
                    </p>
                  ) : null}
                  <p className="tabular-nums text-xs text-[var(--ink-muted)]">
                    {formatDateIN(inv.invoiceDate)}
                  </p>
                </div>
              </Link>
            ))}
            {summary.recentInvoices.length === 0 ? (
              <p className="px-4 py-8 text-center text-xs text-[var(--ink-secondary)]">
                No sales invoices generated yet.
              </p>
            ) : null}
          </div>
        </Panel>
      </div>
    </div>
  );
}
