import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { salesInvoices, users } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { createSaleSchema } from "@/lib/validators";
import { ServiceError } from "@/services/errors";
import { confirmSale } from "@/services/sales";

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const baseQuery = db
    .select({
      id: salesInvoices.id,
      invoiceNo: salesInvoices.invoiceNo,
      customerName: salesInvoices.customerName,
      invoiceDate: salesInvoices.invoiceDate,
      subtotalPaise: salesInvoices.subtotalPaise,
      discountPaise: salesInvoices.discountPaise,
      cgstPaise: salesInvoices.cgstPaise,
      sgstPaise: salesInvoices.sgstPaise,
      totalPaise: salesInvoices.totalPaise,
      createdBy: salesInvoices.createdBy,
      createdByName: users.name,
    })
    .from(salesInvoices)
    .innerJoin(users, eq(salesInvoices.createdBy, users.id));

  const rows =
    auth.user.role === "admin"
      ? await baseQuery.orderBy(desc(salesInvoices.invoiceDate)).limit(100)
      : await baseQuery
          .where(eq(salesInvoices.createdBy, auth.user.id))
          .orderBy(desc(salesInvoices.invoiceDate))
          .limit(100);

  return NextResponse.json({ invoices: rows });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const parsed = createSaleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid sale request" },
        { status: 400 }
      );
    }

    // Customers placing storefront orders cannot apply self-discounts or bill under another name
    const isCustomer = auth.user.role === "customer";
    const result = await confirmSale(db, {
      ...parsed.data,
      discountPercent: isCustomer ? 0 : parsed.data.discountPercent,
      customerName: isCustomer ? auth.user.name : parsed.data.customerName,
      actorId: auth.user.id,
    });

    return NextResponse.json(result, { status: result.duplicate ? 200 : 201 });
  } catch (err) {
    if (err instanceof ServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Sale confirm error:", err);
    return NextResponse.json({ error: "Failed to confirm sale invoice" }, { status: 500 });
  }
}
