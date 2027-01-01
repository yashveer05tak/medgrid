import { NextRequest, NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { batches, medicines, stockMovements, users } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { getBatchExpiryStatus, todayIST } from "@/lib/dates";
import { medicineSchema } from "@/lib/validators";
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
  const [medicine] = await db.select().from(medicines).where(eq(medicines.id, id)).limit(1);
  if (!medicine) {
    return NextResponse.json({ error: "Medicine not found" }, { status: 404 });
  }

  const settings = await getStoreSettings(db);
  const today = todayIST();

  const batchRows = await db
    .select()
    .from(batches)
    .where(eq(batches.medicineId, id))
    .orderBy(asc(batches.expiryDate));

  const enrichedBatches = batchRows.map((b) => ({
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
    .limit(50);

  return NextResponse.json({ medicine, batches: enrichedBatches, movements });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth("admin");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Invalid medicine ID" }, { status: 400 });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = medicineSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid update payload" },
      { status: 400 }
    );
  }

  const [updated] = await db
    .update(medicines)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(medicines.id, id))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Medicine not found" }, { status: 404 });
  }

  return NextResponse.json({ medicine: updated });
}
