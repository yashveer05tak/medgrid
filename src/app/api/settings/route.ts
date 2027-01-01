import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { storeSettings } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { updateSettingsSchema } from "@/lib/validators";
import { getStoreSettings } from "@/services/reports";

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const settings = await getStoreSettings(db);
  return NextResponse.json({ settings });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth("admin");
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = updateSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid settings" },
      { status: 400 }
    );
  }

  await getStoreSettings(db);
  const [updated] = await db
    .update(storeSettings)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(storeSettings.id, 1))
    .returning();

  return NextResponse.json({ settings: updated });
}
