import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { registerCustomerSchema } from "@/lib/validators";
import { hashPassword, isHttpsRequest, setSessionCookie, signSessionToken } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const parsed = registerCustomerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Please complete all required registration fields" },
        { status: 400 }
      );
    }

    const { name, email, password, phone, addressLine, city, state, pincode } = parsed.data;

    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists. Please sign in instead." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);

    // Public self-registration ALWAYS creates a customer account (never staff or admin).
    const [created] = await db
      .insert(users)
      .values({
        name,
        email,
        passwordHash,
        role: "customer",
        phone,
        addressLine,
        city,
        state,
        pincode,
        active: true,
      })
      .returning({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        phone: users.phone,
        addressLine: users.addressLine,
        city: users.city,
        state: users.state,
        pincode: users.pincode,
      });

    const token = await signSessionToken(created);
    const res = NextResponse.json({ user: created }, { status: 201 });
    setSessionCookie(res, token, isHttpsRequest(req));
    return res;
  } catch (err) {
    console.error("Customer registration error:", err);
    return NextResponse.json(
      { error: "Could not create your account right now. Please try again." },
      { status: 500 }
    );
  }
}
