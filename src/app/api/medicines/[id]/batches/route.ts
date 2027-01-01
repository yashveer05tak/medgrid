import { NextRequest, NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { batches } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { getBatchExpiryStatus, todayIST } from "@/lib/dates";
import { getStoreSettings } from "@/services/reports";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth("staff");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Invalid medicine ID" }, { status: 400 });
  }
  const settings = await getStoreSettings(db);
  const today = todayIST();

  const rows = await db
    .select()
    .from(batches)
    .where(eq(batches.medicineId, id))
    .orderBy(asc(batches.expiryDate), asc(batches.batchNo));

  const enriched = rows.map((b) => ({
    id: b.id,
    medicineId: b.medicineId,
    batchNo: b.batchNo,
    expiryDate: b.expiryDate,
    onHandQty: b.onHandQty,
    salePricePaise: b.salePricePaise,
    createdAt: b.createdAt,
    ...(auth.user.role === "admin" ? { costPaise: b.costPaise } : {}),
    expiryStatus: getBatchExpiryStatus(b.expiryDate, settings.expiryWarningDays, today),
  }));

  return NextResponse.json({ batches: enriched });
}
