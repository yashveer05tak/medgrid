import { NextResponse } from "next/server";
import { db } from "@/db";
import { requireAuth } from "@/lib/auth";
import { getAlerts } from "@/services/reports";

export async function GET() {
  const auth = await requireAuth("staff");
  if (auth.error) return auth.error;

  const alerts = await getAlerts(db);
  return NextResponse.json(alerts);
}
