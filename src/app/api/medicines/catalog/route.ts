import { NextResponse } from "next/server";
import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { batches, medicines } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { getBatchExpiryStatus, todayIST } from "@/lib/dates";
import { getStoreSettings } from "@/services/reports";

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const today = todayIST();

  const [settings, medRows, batchRows] = await Promise.all([
    getStoreSettings(db),
    db
      .select({
        id: medicines.id,
        name: medicines.name,
        category: medicines.category,
        strength: medicines.strength,
        manufacturer: medicines.manufacturer,
        unit: medicines.unit,
        gstRate: medicines.gstRate,
        reorderLevel: medicines.reorderLevel,
      })
      .from(medicines)
      .where(eq(medicines.active, true))
      .orderBy(asc(medicines.name)),
    db
      .select({
        id: batches.id,
        medicineId: batches.medicineId,
        batchNo: batches.batchNo,
        expiryDate: batches.expiryDate,
        onHandQty: batches.onHandQty,
        salePricePaise: batches.salePricePaise,
      })
      .from(batches)
      .where(sql`${batches.onHandQty} > 0 AND ${batches.expiryDate} >= ${today}`)
      .orderBy(asc(batches.expiryDate), asc(batches.createdAt), asc(batches.id)),
  ]);

  const batchesByMed = new Map<
    string,
    Array<{
      id: string;
      batchNo: string;
      expiryDate: string;
      onHandQty: number;
      salePricePaise: number;
      expiryStatus: "near_expiry" | "valid";
    }>
  >();

  for (const b of batchRows) {
    const status = getBatchExpiryStatus(b.expiryDate, settings.expiryWarningDays, today);
    if (status === "expired") continue;
    const list = batchesByMed.get(b.medicineId) ?? [];
    list.push({
      id: b.id,
      batchNo: b.batchNo,
      expiryDate: b.expiryDate,
      onHandQty: b.onHandQty,
      salePricePaise: b.salePricePaise,
      expiryStatus: status,
    });
    batchesByMed.set(b.medicineId, list);
  }

  const items = medRows.map((m) => {
    const medBatches = batchesByMed.get(m.id) ?? [];
    const saleableQty = medBatches.reduce((sum, b) => sum + b.onHandQty, 0);
    return {
      ...m,
      saleableQty,
      minExpiry: medBatches[0]?.expiryDate ?? null,
      minSalePricePaise: medBatches.length
        ? Math.min(...medBatches.map((b) => b.salePricePaise))
        : null,
      batches: medBatches,
    };
  });

  return NextResponse.json({
    today,
    warningDays: settings.expiryWarningDays,
    items,
  });
}
