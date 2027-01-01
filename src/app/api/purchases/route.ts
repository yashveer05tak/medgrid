import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { purchases, suppliers, users } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { createPurchaseSchema } from "@/lib/validators";
import { ServiceError } from "@/services/errors";
import { confirmPurchase } from "@/services/purchases";

export async function GET() {
  const auth = await requireAuth("admin");
  if (auth.error) return auth.error;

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
      createdAt: purchases.createdAt,
    })
    .from(purchases)
    .innerJoin(suppliers, eq(purchases.supplierId, suppliers.id))
    .innerJoin(users, eq(purchases.createdBy, users.id))
    .orderBy(desc(purchases.purchaseDate), desc(purchases.createdAt))
    .limit(100);

  return NextResponse.json({ purchases: rows });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth("admin");
  if (auth.error) return auth.error;

  try {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const parsed = createPurchaseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid purchase receipt" },
        { status: 400 }
      );
    }

    const result = await confirmPurchase(db, {
      ...parsed.data,
      actorId: auth.user.id,
    });

    return NextResponse.json(result, { status: result.duplicate ? 200 : 201 });
  } catch (err) {
    if (err instanceof ServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Purchase confirm error:", err);
    return NextResponse.json({ error: "Failed to confirm purchase" }, { status: 500 });
  }
}
