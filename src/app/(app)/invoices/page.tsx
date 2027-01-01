import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { Plus, Printer } from "lucide-react";
import { db } from "@/db";
import { salesInvoices, users } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { formatDateIN } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { PageHeader, Panel } from "@/components/ui/primitives";

export const dynamic = "force-dynamic";

export default async function InvoicesPage() {
  const user = (await getSessionUser())!;

  const baseQuery = db
    .select({
      id: salesInvoices.id,
      invoiceNo: salesInvoices.invoiceNo,
      customerName: salesInvoices.customerName,
      invoiceDate: salesInvoices.invoiceDate,
      cgstPaise: salesInvoices.cgstPaise,
      sgstPaise: salesInvoices.sgstPaise,
      totalPaise: salesInvoices.totalPaise,
      createdByName: users.name,
    })
    .from(salesInvoices)
    .innerJoin(users, eq(salesInvoices.createdBy, users.id));

  const rows =
    user.role === "admin"
      ? await baseQuery.orderBy(desc(salesInvoices.invoiceDate)).limit(100)
      : await baseQuery
          .where(eq(salesInvoices.createdBy, user.id))
          .orderBy(desc(salesInvoices.invoiceDate))
          .limit(100);

  return (
    <div>
      <PageHeader
        title={
          user.role === "admin"
            ? "Sales Invoices"
            : user.role === "staff"
              ? "Shift Bills & GST Invoices"
              : "My Orders & GST Bills"
        }
        description={
          user.role === "admin"
            ? "All confirmed GST tax invoices"
            : user.role === "staff"
              ? "Bills issued during your counter shift"
              : "Your completed orders and printable tax bills"
        }
        actions={
          <Link
            href={user.role === "customer" ? "/" : "/billing"}
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent-primary)] px-3.5 py-2 text-sm font-medium text-white hover:bg-[var(--accent-hover)]"
          >
            <Plus className="h-4 w-4" />
            {user.role === "customer" ? "Shop Medicines" : "New Sale Invoice"}
          </Link>
        }
      />

      <Panel className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-muted)] text-xs text-[var(--ink-secondary)]">
              <tr>
                <th className="px-4 py-3 font-medium">Invoice No</th>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Customer</th>
                <th className="px-4 py-3 text-right font-medium">GST (CGST+SGST)</th>
                <th className="px-4 py-3 text-right font-medium">Total</th>
                <th className="px-4 py-3 font-medium">Billed By</th>
                <th className="px-4 py-3 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {rows.map((inv) => (
                <tr key={inv.id} className="hover:bg-[var(--bg-canvas)]">
                  <td className="font-mono tabular-nums px-4 py-3 font-semibold text-[var(--accent-primary)]">
                    <Link href={`/invoices/${inv.id}`} className="hover:underline">
                      {inv.invoiceNo}
                    </Link>
                  </td>
                  <td className="tabular-nums px-4 py-3 text-xs text-[var(--ink-secondary)]">
                    {formatDateIN(inv.invoiceDate)}
                  </td>
                  <td className="px-4 py-3">{inv.customerName}</td>
                  <td className="tabular-nums px-4 py-3 text-right text-xs text-[var(--ink-secondary)]">
                    {formatINR(inv.cgstPaise + inv.sgstPaise)}
                  </td>
                  <td className="tabular-nums px-4 py-3 text-right font-semibold">
                    {formatINR(inv.totalPaise)}
                  </td>
                  <td className="px-4 py-3 text-xs text-[var(--ink-secondary)]">
                    {inv.createdByName}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/invoices/${inv.id}`}
                      className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-muted)]"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      View / Print
                    </Link>
                  </td>
                </tr>
              ))}
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-xs text-[var(--ink-secondary)]">
                    No invoices recorded yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
