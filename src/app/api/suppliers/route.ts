import { NextRequest, NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { suppliers } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { supplierSchema } from "@/lib/validators";

export async function GET() {
  const auth = await requireAuth("admin");
  if (auth.error) return auth.error;

  const rows = await db.select().from(suppliers).orderBy(asc(suppliers.name));
  return NextResponse.json({ suppliers: rows });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth("admin");
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = supplierSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid supplier data" },
      { status: 400 }
    );
  }

  const [created] = await db.insert(suppliers).values(parsed.data).returning();
  return NextResponse.json({ supplier: created }, { status: 201 });
}
