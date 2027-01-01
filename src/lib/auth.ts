import { cache } from "react";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";

export const SESSION_COOKIE_NAME = "sm_session";

export type UserRole = "admin" | "staff" | "customer";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone?: string;
  addressLine?: string;
  city?: string;
  state?: string;
  pincode?: string;
}

export function getHomePathForRole(role: UserRole): string {
  if (role === "admin") return "/admin";
  if (role === "staff") return "/staff";
  return "/";
}

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("JWT_SECRET environment variable must be set (min 16 chars)");
  }
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function signSessionToken(user: SessionUser): Promise<string> {
  return new SignJWT({
    sub: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("12h")
    .sign(getJwtSecret());
}

declare global {
  // eslint-disable-next-line no-var
  var __userActiveCache: Map<string, { user: SessionUser; active: boolean; expiresAt: number }> | undefined;
}

const userCache =
  globalThis.__userActiveCache ??
  (globalThis.__userActiveCache = new Map());

export function invalidateUserCache(userId?: string): void {
  if (userId) userCache.delete(userId);
  else userCache.clear();
}

export async function verifySessionToken(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (typeof payload.sub !== "string") return null;
    if (
      typeof payload.name === "string" &&
      typeof payload.email === "string" &&
      (payload.role === "admin" || payload.role === "staff" || payload.role === "customer")
    ) {
      return {
        id: payload.sub,
        name: payload.name,
        email: payload.email,
        role: payload.role,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const verified = await verifySessionToken(token);
  if (!verified) return null;

  const now = Date.now();
  const cached = userCache.get(verified.id);
  if (cached && cached.expiresAt > now) {
    return cached.active ? cached.user : null;
  }

  // Opportunistic eviction so userCache never grows unbounded
  if (userCache.size > 500) {
    for (const [k, v] of userCache) {
      if (v.expiresAt <= now) userCache.delete(k);
    }
    if (userCache.size > 500) {
      const oldestKey = userCache.keys().next().value;
      if (oldestKey) userCache.delete(oldestKey);
    }
  }

  const [user] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      phone: users.phone,
      addressLine: users.addressLine,
      city: users.city,
      state: users.state,
      pincode: users.pincode,
      active: users.active,
    })
    .from(users)
    .where(eq(users.id, verified.id))
    .limit(1);

  if (!user) {
    userCache.delete(verified.id);
    return null;
  }
  const sessionUser: SessionUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone,
    addressLine: user.addressLine,
    city: user.city,
    state: user.state,
    pincode: user.pincode,
  };
  userCache.set(verified.id, {
    user: sessionUser,
    active: user.active,
    expiresAt: now + 30_000,
  });

  if (!user.active) return null;
  return sessionUser;
});

export async function requireAuth(
  requiredRole?: UserRole | UserRole[]
): Promise<{ user: SessionUser; error?: never } | { user?: never; error: NextResponse }> {
  const user = await getSessionUser();
  if (!user) {
    return { error: NextResponse.json({ error: "Authentication required" }, { status: 401 }) };
  }
  if (requiredRole === "admin" && user.role !== "admin") {
    return { error: NextResponse.json({ error: "Administrator permission required" }, { status: 403 }) };
  }
  if (requiredRole === "staff" && user.role !== "staff" && user.role !== "admin") {
    return { error: NextResponse.json({ error: "Staff permission required" }, { status: 403 }) };
  }
  if (Array.isArray(requiredRole) && !requiredRole.includes(user.role)) {
    return { error: NextResponse.json({ error: "Insufficient permissions" }, { status: 403 }) };
  }
  return { user };
}

export function isHttpsRequest(req?: { headers: { get(name: string): string | null }; nextUrl?: { protocol: string } }): boolean {
  if (!req) return false;
  const proto = req.headers.get("x-forwarded-proto") ?? req.nextUrl?.protocol ?? "";
  return proto.startsWith("https");
}

export function setSessionCookie(response: NextResponse, token: string, secure = false): void {
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

export function clearSessionCookie(response: NextResponse, secure = false): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: 0,
  });
}
