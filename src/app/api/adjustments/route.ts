import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { requireAuth } from "@/lib/auth";
import { createAdjustmentSchema } from "@/lib/validators";
import { createStockAdjustment } from "@/services/adjustments";
import { ServiceError } from "@/services/errors";
import { getMovementsReport } from "@/services/reports";

export async function GET(req: NextRequest) {
  const auth = await requireAuth("admin");
  if (auth.error) return auth.error;

  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from") ?? undefined;
  const to = searchParams.get("to") ?? undefined;
  const isoRe = /^\d{4}-\d{2}-\d{2}$/;
  if ((from && !isoRe.test(from)) || (to && !isoRe.test(to))) {
    return NextResponse.json({ error: "Date filters must use YYYY-MM-DD format" }, { status: 400 });
  }

  const movements = await getMovementsReport(db, from, to);
  return NextResponse.json({ movements });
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
    const parsed = createAdjustmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid adjustment payload" },
        { status: 400 }
      );
    }

    const result = await createStockAdjustment(db, {
      ...parsed.data,
      actorId: auth.user.id,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof ServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Adjustment error:", err);
    return NextResponse.json({ error: "Failed to record adjustment" }, { status: 500 });
  }
}
