import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { batches, medicines, purchaseItems, purchases, suppliers, users } from "@/db/schema";
import { requireAuth } from "@/lib/auth";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth("admin");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Invalid purchase ID" }, { status: 400 });
  }
  const [purchase] = await db
    .select({
      id: purchases.id,
      receiptRef: purchases.receiptRef,
      purchaseDate: purchases.purchaseDate,
      subtotalPaise: purchases.subtotalPaise,
      taxPaise: purchases.taxPaise,
      totalPaise: purchases.totalPaise,
      supplierName: suppliers.name,
      supplierPhone: suppliers.phone,
      supplierGstin: suppliers.gstin,
      createdByName: users.name,
      createdAt: purchases.createdAt,
    })
    .from(purchases)
    .innerJoin(suppliers, eq(purchases.supplierId, suppliers.id))
    .innerJoin(users, eq(purchases.createdBy, users.id))
    .where(eq(purchases.id, id))
    .limit(1);

  if (!purchase) {
    return NextResponse.json({ error: "Purchase receipt not found" }, { status: 404 });
  }

  const items = await db
    .select({
      id: purchaseItems.id,
      medicineName: medicines.name,
      strength: medicines.strength,
      batchNo: batches.batchNo,
      expiryDate: batches.expiryDate,
      qty: purchaseItems.qty,
      unitCostPaise: purchaseItems.unitCostPaise,
      gstRate: purchaseItems.gstRate,
      lineTaxPaise: purchaseItems.lineTaxPaise,
      lineTotalPaise: purchaseItems.lineTotalPaise,
    })
    .from(purchaseItems)
    .innerJoin(medicines, eq(purchaseItems.medicineId, medicines.id))
    .innerJoin(batches, eq(purchaseItems.batchId, batches.id))
    .where(eq(purchaseItems.purchaseId, id));

  return NextResponse.json({ purchase, items });
}
