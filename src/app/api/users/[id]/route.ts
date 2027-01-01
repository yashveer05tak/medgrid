import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { hashPassword, invalidateUserCache, requireAuth } from "@/lib/auth";
import { updateUserSchema } from "@/lib/validators";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth("admin");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = updateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid user update" },
      { status: 400 }
    );
  }

  if (id === auth.user.id && parsed.data.active === false) {
    return NextResponse.json({ error: "You cannot deactivate your own account" }, { status: 400 });
  }
  if (id === auth.user.id && parsed.data.role && parsed.data.role !== "admin") {
    return NextResponse.json({ error: "You cannot remove your own administrator role" }, { status: 400 });
  }

  const updateFields: Partial<{
    name: string;
    role: "admin" | "staff" | "customer";
    active: boolean;
    passwordHash: string;
  }> = {};

  if (parsed.data.name !== undefined) updateFields.name = parsed.data.name;
  if (parsed.data.role !== undefined) updateFields.role = parsed.data.role;
  if (parsed.data.active !== undefined) updateFields.active = parsed.data.active;
  if (parsed.data.password) {
    updateFields.passwordHash = await hashPassword(parsed.data.password);
  }

  const [updated] = await db
    .update(users)
    .set(updateFields)
    .where(eq(users.id, id))
    .returning({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      active: users.active,
      createdAt: users.createdAt,
    });

  if (!updated) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  invalidateUserCache(id);

  return NextResponse.json({ user: updated });
}
