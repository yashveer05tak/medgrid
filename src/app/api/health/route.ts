import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await db.execute(sql`SELECT 1`);
    return NextResponse.json(
      { ok: true, service: "medgrid-erp" },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("Health check failed:", err);
    return NextResponse.json(
      { ok: false, error: "Database unreachable" },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
