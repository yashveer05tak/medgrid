import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { batches, medicines, saleItems, salesInvoices, users } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { getStoreSettings } from "@/services/reports";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Invalid invoice ID" }, { status: 400 });
  }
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

  if (!invoice) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }

  // Prevent IDOR: non-admins can only view invoices they created
  if (auth.user.role !== "admin" && invoice.createdBy !== auth.user.id) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }

  const items = await db
    .select({
      id: saleItems.id,
      medicineId: saleItems.medicineId,
      medicineName: medicines.name,
      strength: medicines.strength,
      unit: medicines.unit,
      manufacturer: medicines.manufacturer,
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

  return NextResponse.json({ invoice, items, store });
}
