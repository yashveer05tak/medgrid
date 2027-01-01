import Link from "next/link";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { Plus } from "lucide-react";
import { db } from "@/db";
import { purchases, suppliers, users } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { formatDateIN } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { PageHeader, Panel } from "@/components/ui/primitives";

export const dynamic = "force-dynamic";

export default async function PurchasesPage() {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") redirect("/");

  const rows = await db
    .select({
      id: purchases.id,
      receiptRef: purchases.receiptRef,
      purchaseDate: purchases.purchaseDate,
      subtotalPaise: purchases.subtotalPaise,
      taxPaise: purchases.taxPaise,
      totalPaise: purchases.totalPaise,
      supplierName: suppliers.name,
      createdByName: users.name,
    })
    .from(purchases)
    .innerJoin(suppliers, eq(purchases.supplierId, suppliers.id))
    .innerJoin(users, eq(purchases.createdBy, users.id))
    .orderBy(desc(purchases.purchaseDate), desc(purchases.createdAt))
    .limit(100);

  return (
    <div>
      <PageHeader
        title="Supplier Purchases"
        description="Confirmed purchase receipts and atomic batch stock inflows."
        actions={
          <Link
            href="/purchases/new"
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent-primary)] px-3.5 py-2 text-sm font-medium text-white hover:bg-[var(--accent-hover)]"
          >
            <Plus className="h-4 w-4" />
            Record Purchase Receipt
          </Link>
        }
      />

      <Panel className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-muted)] text-xs text-[var(--ink-secondary)]">
              <tr>
                <th className="px-4 py-3 font-medium">Receipt Ref</th>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Supplier</th>
                <th className="px-4 py-3 text-right font-medium">Subtotal</th>
                <th className="px-4 py-3 text-right font-medium">GST</th>
                <th className="px-4 py-3 text-right font-medium">Total</th>
                <th className="px-4 py-3 font-medium">Recorded By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {rows.map((p) => (
                <tr key={p.id} className="hover:bg-[var(--bg-canvas)]">
                  <td className="tabular-nums px-4 py-3 font-semibold">{p.receiptRef}</td>
                  <td className="tabular-nums px-4 py-3 text-xs text-[var(--ink-secondary)]">
                    {formatDateIN(p.purchaseDate)}
                  </td>
                  <td className="px-4 py-3">{p.supplierName}</td>
                  <td className="tabular-nums px-4 py-3 text-right text-xs">
                    {formatINR(p.subtotalPaise)}
                  </td>
                  <td className="tabular-nums px-4 py-3 text-right text-xs text-[var(--ink-secondary)]">
                    {formatINR(p.taxPaise)}
                  </td>
                  <td className="tabular-nums px-4 py-3 text-right font-semibold">
                    {formatINR(p.totalPaise)}
                  </td>
                  <td className="px-4 py-3 text-xs text-[var(--ink-secondary)]">
                    {p.createdByName}
                  </td>
                </tr>
              ))}
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-xs text-[var(--ink-secondary)]">
                    No purchase receipts recorded yet.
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
