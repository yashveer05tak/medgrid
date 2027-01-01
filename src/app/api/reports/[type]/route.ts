import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { requireAuth } from "@/lib/auth";
import { toCsv } from "@/lib/csv";
import { formatDateIN } from "@/lib/dates";
import {
  getInventoryReport,
  getMovementsReport,
  getPurchasesReport,
  getSalesReport,
} from "@/services/reports";

const paiseToRupeesStr = (p: number) => (p / 100).toFixed(2);

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ type: string }> }
) {
  const auth = await requireAuth("admin");
  if (auth.error) return auth.error;

  const { type } = await context.params;
  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from") || undefined;
  const to = searchParams.get("to") || undefined;
  const isoRe = /^\d{4}-\d{2}-\d{2}$/;
  if ((from && !isoRe.test(from)) || (to && !isoRe.test(to))) {
    return NextResponse.json({ error: "Date filters must use YYYY-MM-DD format" }, { status: 400 });
  }
  const format = searchParams.get("format") || "json";

  if (type === "sales") {
    const rows = await getSalesReport(db, from, to);
    if (format === "csv") {
      const csv = toCsv(
        ["Invoice No", "Date", "Customer", "Subtotal (INR)", "Discount (INR)", "CGST (INR)", "SGST (INR)", "Total (INR)", "Billed By"],
        rows.map((r) => [
          r.invoiceNo,
          formatDateIN(r.invoiceDate),
          r.customerName,
          paiseToRupeesStr(r.subtotalPaise),
          paiseToRupeesStr(r.discountPaise),
          paiseToRupeesStr(r.cgstPaise),
          paiseToRupeesStr(r.sgstPaise),
          paiseToRupeesStr(r.totalPaise),
          r.createdByName,
        ])
      );
      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="medgrid-sales-report.csv"`,
        },
      });
    }
    return NextResponse.json({ rows });
  }

  if (type === "purchases") {
    const rows = await getPurchasesReport(db, from, to);
    if (format === "csv") {
      const csv = toCsv(
        ["Receipt Ref", "Purchase Date", "Supplier", "Subtotal (INR)", "Tax (INR)", "Total (INR)", "Recorded By"],
        rows.map((r) => [
          r.receiptRef,
          r.purchaseDate,
          r.supplierName,
          paiseToRupeesStr(r.subtotalPaise),
          paiseToRupeesStr(r.taxPaise),
          paiseToRupeesStr(r.totalPaise),
          r.createdByName,
        ])
      );
      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="medgrid-purchases-report.csv"`,
        },
      });
    }
    return NextResponse.json({ rows });
  }

  if (type === "inventory") {
    const rows = await getInventoryReport(db);
    if (format === "csv") {
      const csv = toCsv(
        ["Medicine", "Category", "Strength", "Manufacturer", "Unit", "GST %", "Reorder Level", "On-Hand Qty", "Saleable Qty", "Cost Value (INR)", "Active"],
        rows.map((r) => [
          r.name,
          r.category,
          r.strength,
          r.manufacturer,
          r.unit,
          r.gstRate,
          r.reorderLevel,
          r.onHandQty,
          r.saleableQty,
          paiseToRupeesStr(r.stockValuePaise),
          r.active ? "Yes" : "No",
        ])
      );
      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="medgrid-inventory-report.csv"`,
        },
      });
    }
    return NextResponse.json({ rows });
  }

  if (type === "movements") {
    const rows = await getMovementsReport(db, from, to);
    if (format === "csv") {
      const csv = toCsv(
        ["Timestamp", "Medicine", "Batch No", "Delta Qty", "Source", "Reason", "Actor"],
        rows.map((r) => [
          new Date(r.createdAt).toISOString(),
          r.medicineName,
          r.batchNo,
          r.deltaQty,
          r.sourceType,
          r.reason,
          r.actorName,
        ])
      );
      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="medgrid-movements-report.csv"`,
        },
      });
    }
    return NextResponse.json({ rows });
  }

  return NextResponse.json({ error: "Unknown report type" }, { status: 404 });
}
