import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { asc, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { ArrowLeft } from "lucide-react";
import { db } from "@/db";
import { batches, medicines, stockMovements, users } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { formatDateIN, getBatchExpiryStatus, todayIST } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { getStoreSettings } from "@/services/reports";
import { PageHeader, Panel, StatusBadge } from "@/components/ui/primitives";

export const dynamic = "force-dynamic";

export default async function MedicineDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role === "customer") redirect("/");
  const isAdmin = user.role === "admin";

  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();

  const [med] = await db.select().from(medicines).where(eq(medicines.id, id)).limit(1);
  if (!med) notFound();

  const settings = await getStoreSettings(db);
  const today = todayIST();

  const batchRows = await db
    .select()
    .from(batches)
    .where(eq(batches.medicineId, id))
    .orderBy(asc(batches.expiryDate));

  const movements = await db
    .select({
      id: stockMovements.id,
      batchNo: batches.batchNo,
      deltaQty: stockMovements.deltaQty,
      sourceType: stockMovements.sourceType,
      reason: stockMovements.reason,
      actorName: users.name,
      createdAt: stockMovements.createdAt,
    })
    .from(stockMovements)
    .innerJoin(batches, eq(stockMovements.batchId, batches.id))
    .innerJoin(users, eq(stockMovements.actorId, users.id))
    .where(eq(batches.medicineId, id))
    .orderBy(desc(stockMovements.createdAt))
    .limit(30);

  const onHand = batchRows.reduce((acc, b) => acc + b.onHandQty, 0);
  const saleable = med.active
    ? batchRows.reduce((acc, b) => (b.expiryDate >= today ? acc + b.onHandQty : acc), 0)
    : 0;

  return (
    <div>
      <div className="mb-3">
        <Link
          href="/inventory"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Catalog
        </Link>
      </div>

      <PageHeader
        title={`${med.name} (${med.strength})`}
        description={`${med.category}, ${med.manufacturer}, ${med.unit}, GST ${med.gstRate}%`}
        actions={
          <div className="flex items-center gap-2">
            <StatusBadge tone={med.active ? "success" : "neutral"}>
              {med.active ? "Active" : "Inactive"}
            </StatusBadge>
            <StatusBadge tone={saleable <= med.reorderLevel ? "warning" : "success"}>
              <span className="tabular-nums">Saleable: {saleable} / On-hand: {onHand}</span>
            </StatusBadge>
          </div>
        }
      />

      <div className="space-y-6">
        <Panel className="overflow-hidden">
          <div className="border-b border-[var(--border-subtle)] px-4 py-3">
            <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
              Batches (FEFO Order)
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-muted)] text-xs text-[var(--ink-secondary)]">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Batch No</th>
                  <th className="px-4 py-2.5 font-medium">Expiry Date</th>
                  <th className="px-4 py-2.5 text-right font-medium">On-Hand</th>
                  {isAdmin ? (
                    <th className="px-4 py-2.5 text-right font-medium">Purchase Cost</th>
                  ) : null}
                  <th className="px-4 py-2.5 text-right font-medium">Selling Price</th>
                  <th className="px-4 py-2.5 font-medium">State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {batchRows.map((b) => {
                  const status = getBatchExpiryStatus(
                    b.expiryDate,
                    settings.expiryWarningDays,
                    today
                  );
                  return (
                    <tr key={b.id}>
                      <td className="tabular-nums px-4 py-2.5 font-medium">{b.batchNo}</td>
                      <td className="tabular-nums px-4 py-2.5 text-xs">{formatDateIN(b.expiryDate)}</td>
                      <td className="tabular-nums px-4 py-2.5 text-right font-semibold">
                        {b.onHandQty}
                      </td>
                      {isAdmin ? (
                        <td className="tabular-nums px-4 py-2.5 text-right text-xs">
                          {formatINR(b.costPaise)}
                        </td>
                      ) : null}
                      <td className="tabular-nums px-4 py-2.5 text-right text-xs font-medium">
                        {formatINR(b.salePricePaise)}
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusBadge
                          tone={
                            status === "expired"
                              ? "danger"
                              : status === "near_expiry"
                              ? "warning"
                              : "success"
                          }
                        >
                          {status === "expired"
                            ? "Expired"
                            : status === "near_expiry"
                            ? "Near Expiry"
                            : "Valid"}
                        </StatusBadge>
                      </td>
                    </tr>
                  );
                })}
                {batchRows.length === 0 ? (
                  <tr>
                    <td colSpan={isAdmin ? 6 : 5} className="px-4 py-6 text-center text-xs text-[var(--ink-secondary)]">
                      No batches recorded yet. Record a purchase receipt to add stock.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel className="overflow-hidden">
          <div className="border-b border-[var(--border-subtle)] px-4 py-3">
            <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
              Recent Stock Movements
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-muted)] text-xs text-[var(--ink-secondary)]">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Timestamp</th>
                  <th className="px-4 py-2.5 font-medium">Batch</th>
                  <th className="px-4 py-2.5 font-medium">Source</th>
                  <th className="px-4 py-2.5 text-right font-medium">Delta</th>
                  <th className="px-4 py-2.5 font-medium">Reason</th>
                  <th className="px-4 py-2.5 font-medium">Actor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {movements.map((mv) => (
                  <tr key={mv.id}>
                    <td className="tabular-nums px-4 py-2.5 text-xs text-[var(--ink-secondary)]">
                      {formatDateIN(mv.createdAt)}
                    </td>
                    <td className="tabular-nums px-4 py-2.5 text-xs font-medium">{mv.batchNo}</td>
                    <td className="px-4 py-2.5 text-xs capitalize">{mv.sourceType.replace(/_/g, " ")}</td>
                    <td
                      className={`tabular-nums px-4 py-2.5 text-right font-semibold ${
                        mv.deltaQty > 0 ? "text-emerald-700" : "text-red-700"
                      }`}
                    >
                      {mv.deltaQty > 0 ? `+${mv.deltaQty}` : mv.deltaQty}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-[var(--ink-secondary)]">{mv.reason}</td>
                    <td className="px-4 py-2.5 text-xs text-[var(--ink-secondary)]">{mv.actorName}</td>
                  </tr>
                ))}
                {movements.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-xs text-[var(--ink-secondary)]">
                      No stock movements recorded yet.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </div>
  );
}
