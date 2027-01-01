import { NextResponse } from "next/server";
import { db } from "@/db";
import { requireAuth } from "@/lib/auth";
import { getDashboardSummary } from "@/services/reports";

export async function GET() {
  const auth = await requireAuth("staff");
  if (auth.error) return auth.error;

  const summary = await getDashboardSummary(
    db,
    auth.user.role === "admin" ? "admin" : "staff"
  );
  return NextResponse.json(summary);
}
