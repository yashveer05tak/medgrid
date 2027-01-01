import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { ArrowLeft } from "lucide-react";
import { db } from "@/db";
import { batches, medicines, saleItems, salesInvoices, users } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { formatDateIN } from "@/lib/dates";
import { amountToWordsINR, formatINR } from "@/lib/money";
import { getStoreSettings } from "@/services/reports";
import { PrintButton } from "@/components/invoice/PrintButton";

export const dynamic = "force-dynamic";

export default async function InvoiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();

  const [invoice] = await db
    .select({
      id: salesInvoices.id,
      invoiceNo: salesInvoices.invoiceNo,
      customerName: salesInvoices.customerName,
      invoiceDate: salesInvoices.invoiceDate,
      subtotalPaise: salesInvoices.subtotalPaise,
      discountPercent: salesInvoices.discountPercent,
      discountPaise: salesInvoices.discountPaise,
      cgstPaise: salesInvoices.cgstPaise,
      sgstPaise: salesInvoices.sgstPaise,
      totalPaise: salesInvoices.totalPaise,
      createdBy: salesInvoices.createdBy,
      createdByName: users.name,
    })
    .from(salesInvoices)
    .innerJoin(users, eq(salesInvoices.createdBy, users.id))
    .where(eq(salesInvoices.id, id))
    .limit(1);

  if (!invoice) notFound();
  if (user.role !== "admin" && invoice.createdBy !== user.id) notFound();

  const items = await db
    .select({
      id: saleItems.id,
      medicineName: medicines.name,
      strength: medicines.strength,
      unit: medicines.unit,
      batchNo: batches.batchNo,
      expiryDate: batches.expiryDate,
      qty: saleItems.qty,
      unitPricePaise: saleItems.unitPricePaise,
      gstRate: saleItems.gstRate,
      taxablePaise: saleItems.taxablePaise,
      cgstPaise: saleItems.cgstPaise,
      sgstPaise: saleItems.sgstPaise,
      lineTotalPaise: saleItems.lineTotalPaise,
    })
    .from(saleItems)
    .innerJoin(medicines, eq(saleItems.medicineId, medicines.id))
    .innerJoin(batches, eq(saleItems.batchId, batches.id))
    .where(eq(saleItems.saleId, id));

  const store = await getStoreSettings(db);

  return (
    <div>
      <div className="no-print mb-4 flex items-center justify-between">
        <Link
          href="/invoices"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Invoices
        </Link>
        <PrintButton />
      </div>

      {/* A4 Tax Invoice Surface */}
      <div className="print-only-surface mx-auto w-full max-w-5xl rounded-xl border border-[var(--border-subtle)] bg-white p-8 print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none">
        <div className="flex flex-col justify-between gap-4 border-b border-stone-300 pb-5 sm:flex-row">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-stone-900">
              {store.storeName}
            </h1>
            <p className="mt-1 text-xs text-stone-600">{store.address}</p>
            <p className="mt-0.5 text-xs text-stone-600">
              Phone: {store.phone}
            </p>
            <p className="mt-0.5 text-xs text-stone-600">
              GSTIN: <span className="tabular-nums font-medium">{store.gstin}</span>
            </p>
            <p className="mt-0.5 text-xs text-stone-600">
              Drug License: <span className="tabular-nums font-medium">{store.dlNumber}</span>
            </p>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-sm font-bold uppercase tracking-wide text-stone-900">
              Tax Invoice
            </p>
            <p className="tabular-nums mt-1 text-sm font-semibold text-stone-900">
              {invoice.invoiceNo}
            </p>
            <p className="tabular-nums mt-0.5 text-xs text-stone-600">
              Date: {formatDateIN(invoice.invoiceDate)}
            </p>
            <p className="mt-0.5 text-xs text-stone-600">
              Billed by: {invoice.createdByName}
            </p>
          </div>
        </div>

        <div className="my-4 flex flex-wrap justify-between gap-2 text-xs text-stone-700">
          <div>
            <span className="font-semibold">Patient / Customer:</span> {invoice.customerName}
          </div>
          <div>
            <span className="font-semibold">Currency:</span> INR (₹)
          </div>
        </div>

        <div className="overflow-x-auto print:overflow-visible">
        <table className="w-full min-w-[680px] border-collapse border border-stone-300 text-left text-xs">
          <thead>
            <tr className="bg-stone-100 text-stone-800">
              <th className="border border-stone-300 px-2.5 py-2 font-semibold">#</th>
              <th className="border border-stone-300 px-2.5 py-2 font-semibold">Medicine</th>
              <th className="border border-stone-300 px-2.5 py-2 font-semibold">Batch</th>
              <th className="border border-stone-300 px-2.5 py-2 font-semibold">Expiry</th>
              <th className="border border-stone-300 px-2.5 py-2 text-right font-semibold">Qty</th>
              <th className="border border-stone-300 px-2.5 py-2 text-right font-semibold">Rate</th>
              <th className="border border-stone-300 px-2.5 py-2 text-right font-semibold">GST %</th>
              <th className="border border-stone-300 px-2.5 py-2 text-right font-semibold">CGST</th>
              <th className="border border-stone-300 px-2.5 py-2 text-right font-semibold">SGST</th>
              <th className="border border-stone-300 px-2.5 py-2 text-right font-semibold">Total</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, idx) => (
              <tr key={item.id}>
                <td className="tabular-nums border border-stone-300 px-2.5 py-2">{idx + 1}</td>
                <td className="border border-stone-300 px-2.5 py-2 font-medium text-stone-900">
                  {item.medicineName} <span className="font-normal text-stone-600">{item.strength}</span>
                </td>
                <td className="tabular-nums border border-stone-300 px-2.5 py-2">{item.batchNo}</td>
                <td className="tabular-nums border border-stone-300 px-2.5 py-2">{formatDateIN(item.expiryDate)}</td>
                <td className="tabular-nums border border-stone-300 px-2.5 py-2 text-right">{item.qty}</td>
                <td className="tabular-nums border border-stone-300 px-2.5 py-2 text-right">
                  {formatINR(item.unitPricePaise)}
                </td>
                <td className="tabular-nums border border-stone-300 px-2.5 py-2 text-right">{item.gstRate}%</td>
                <td className="tabular-nums border border-stone-300 px-2.5 py-2 text-right">
                  {formatINR(item.cgstPaise)}
                </td>
                <td className="tabular-nums border border-stone-300 px-2.5 py-2 text-right">
                  {formatINR(item.sgstPaise)}
                </td>
                <td className="tabular-nums border border-stone-300 px-2.5 py-2 text-right font-semibold">
                  {formatINR(item.lineTotalPaise)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>

        <div className="mt-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="text-xs text-stone-700">
            <p className="font-semibold">Amount in Words:</p>
            <p className="mt-0.5">{amountToWordsINR(invoice.totalPaise)}</p>
          </div>
          <div className="w-full max-w-xs space-y-1 text-xs">
            <div className="flex justify-between text-stone-700">
              <span>Subtotal (excl. GST)</span>
              <span className="tabular-nums">{formatINR(invoice.subtotalPaise)}</span>
            </div>
            {invoice.discountPaise > 0 ? (
              <div className="flex justify-between text-stone-700">
                <span>Discount ({invoice.discountPercent}%)</span>
                <span className="tabular-nums">-{formatINR(invoice.discountPaise)}</span>
              </div>
            ) : null}
            <div className="flex justify-between text-stone-700">
              <span>CGST</span>
              <span className="tabular-nums">{formatINR(invoice.cgstPaise)}</span>
            </div>
            <div className="flex justify-between text-stone-700">
              <span>SGST</span>
              <span className="tabular-nums">{formatINR(invoice.sgstPaise)}</span>
            </div>
            <div className="flex justify-between border-t border-stone-300 pt-1.5 text-sm font-bold text-stone-900">
              <span>Grand Total</span>
              <span className="tabular-nums">{formatINR(invoice.totalPaise)}</span>
            </div>
          </div>
        </div>

        <div className="mt-8 flex justify-between border-t border-stone-200 pt-4 text-xs text-stone-600">
          <span>Thank you for choosing {store.storeName}</span>
          <span>Authorized Signatory</span>
        </div>
      </div>
    </div>
  );
}
