import { NextRequest, NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { medicines } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { todayIST } from "@/lib/dates";
import { medicineSchema } from "@/lib/validators";

export async function GET(req: NextRequest) {
  const auth = await requireAuth("staff");
  if (auth.error) return auth.error;

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const category = (searchParams.get("category") ?? "").trim();
  const includeInactive =
    auth.user.role === "admin" && searchParams.get("includeInactive") === "true";
  const rawPage = Number.parseInt(searchParams.get("page") ?? "1", 10);
  const rawSize = Number.parseInt(searchParams.get("pageSize") ?? "25", 10);
  const page = Number.isFinite(rawPage) ? Math.max(1, rawPage) : 1;
  const pageSize = Number.isFinite(rawSize) ? Math.min(100, Math.max(1, rawSize)) : 25;
  const offset = (page - 1) * pageSize;

  const today = todayIST();
  const likePattern = `%${q}%`;

  const whereParts = [sql`1=1`];
  if (!includeInactive) whereParts.push(sql`m.active = true`);
  if (q) {
    whereParts.push(
      sql`(lower(m.name) LIKE ${likePattern} OR lower(m.category) LIKE ${likePattern} OR lower(m.manufacturer) LIKE ${likePattern})`
    );
  }
  if (category && category !== "All") {
    whereParts.push(sql`m.category = ${category}`);
  }

  const whereClause = sql.join(whereParts, sql` AND `);

  const countRes = await db.execute<{ total: string }>(sql`
    SELECT COUNT(*)::text AS total FROM medicines m WHERE ${whereClause}
  `);
  const total = Number(countRes.rows[0]?.total ?? 0);

  const rowsRes = await db.execute<{
    id: string;
    name: string;
    category: string;
    strength: string;
    manufacturer: string;
    unit: string;
    gst_rate: number;
    reorder_level: number;
    active: boolean;
    on_hand_qty: string;
    saleable_qty: string;
    min_expiry: string | null;
    min_sale_price_paise: number | null;
  }>(sql`
    SELECT
      m.id,
      m.name,
      m.category,
      m.strength,
      m.manufacturer,
      m.unit,
      m.gst_rate,
      m.reorder_level,
      m.active,
      COALESCE(SUM(b.on_hand_qty), 0)::text AS on_hand_qty,
      COALESCE(SUM(CASE WHEN m.active = true AND b.expiry_date >= ${today} THEN b.on_hand_qty ELSE 0 END), 0)::text AS saleable_qty,
      MIN(CASE WHEN b.on_hand_qty > 0 AND b.expiry_date >= ${today} THEN b.expiry_date END) AS min_expiry,
      MIN(CASE WHEN b.on_hand_qty > 0 AND b.expiry_date >= ${today} THEN b.sale_price_paise END) AS min_sale_price_paise
    FROM medicines m
    LEFT JOIN batches b ON b.medicine_id = m.id
    WHERE ${whereClause}
    GROUP BY m.id
    ORDER BY m.name ASC
    LIMIT ${pageSize} OFFSET ${offset}
  `);

  const items = rowsRes.rows.map((r) => ({
    id: r.id,
    name: r.name,
    category: r.category,
    strength: r.strength,
    manufacturer: r.manufacturer,
    unit: r.unit,
    gstRate: r.gst_rate,
    reorderLevel: r.reorder_level,
    active: r.active,
    onHandQty: Number(r.on_hand_qty),
    saleableQty: Number(r.saleable_qty),
    minExpiry: r.min_expiry,
    minSalePricePaise: r.min_sale_price_paise,
  }));

  return NextResponse.json({ items, total, page, pageSize });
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
  const parsed = medicineSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid medicine data" },
      { status: 400 }
    );
  }

  const [created] = await db
    .insert(medicines)
    .values({
      name: parsed.data.name,
      category: parsed.data.category,
      strength: parsed.data.strength,
      manufacturer: parsed.data.manufacturer,
      unit: parsed.data.unit,
      gstRate: parsed.data.gstRate,
      reorderLevel: parsed.data.reorderLevel,
      active: parsed.data.active ?? true,
    })
    .returning();

  return NextResponse.json({ medicine: created }, { status: 201 });
}
