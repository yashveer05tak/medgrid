import { Type, type FunctionDeclaration } from "@google/genai";
import { and, asc, desc, eq, ilike, or, sql } from "drizzle-orm";
import type { DbClient } from "@/db";
import { batches, medicines, saleItems, salesInvoices } from "@/db/schema";
import type { SessionUser } from "@/lib/auth";
import { getBatchExpiryStatus, todayIST } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { getAlerts, getDashboardSummary, getStoreSettings } from "@/services/reports";

export const ASSISTANT_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "search_medicines",
    description:
      "Search store medicines by name, category, strength, or manufacturer, returning active stock counts, GST slab, and FEFO-ordered batches.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: "Medicine name, salt keyword, category, or manufacturer to search.",
        },
        limit: {
          type: Type.INTEGER,
          description: "Maximum medicines to return (1-15, default 8).",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "get_store_alerts",
    description:
      "Fetch live store alerts for expired batches, near-expiry batches within the warning window, and medicines below reorder level.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        limit: {
          type: Type.INTEGER,
          description: "Max items per alert category (1-20, default 10).",
        },
      },
    },
  },
  {
    name: "lookup_invoices",
    description:
      "Look up GST sales invoices by invoice number (e.g. SM-2026-0001), customer name, or list recent bills. Staff see only bills they created.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: "Optional invoice number or customer name filter.",
        },
        limit: {
          type: Type.INTEGER,
          description: "Maximum invoices to return (1-15, default 5).",
        },
      },
    },
  },
  {
    name: "get_store_summary",
    description:
      "Get today's operational store summary, active medicine count, expiry horizon, and financial totals (financial totals available to admins only).",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
];

export async function executeAssistantTool(
  db: DbClient,
  user: SessionUser,
  name: string,
  args: Record<string, unknown> = {}
): Promise<Record<string, unknown>> {
  if (user.role === "customer") {
    return { error: "Insufficient permissions to access internal store tools." };
  }

  const isAdmin = user.role === "admin";
  const today = todayIST();

  switch (name) {
    case "search_medicines": {
      const q = String(args.query ?? "").trim();
      const limit = Math.min(15, Math.max(1, Number(args.limit ?? 8) || 8));
      const pattern = `%${q}%`;

      const medRows = await db
        .select({
          id: medicines.id,
          name: medicines.name,
          category: medicines.category,
          strength: medicines.strength,
          manufacturer: medicines.manufacturer,
          unit: medicines.unit,
          gstRate: medicines.gstRate,
          reorderLevel: medicines.reorderLevel,
          active: medicines.active,
        })
        .from(medicines)
        .where(
          q
            ? and(
                eq(medicines.active, true),
                or(
                  ilike(medicines.name, pattern),
                  ilike(medicines.category, pattern),
                  ilike(medicines.manufacturer, pattern),
                  ilike(medicines.strength, pattern)
                )
              )
            : eq(medicines.active, true)
        )
        .orderBy(asc(medicines.name))
        .limit(limit);

      if (medRows.length === 0) {
        return { today, items: [], message: `No active medicines matched "${q}".` };
      }

      const settings = await getStoreSettings(db);
      const medIds = medRows.map((m) => m.id);
      const batchRows = await db
        .select({
          id: batches.id,
          medicineId: batches.medicineId,
          batchNo: batches.batchNo,
          expiryDate: batches.expiryDate,
          onHandQty: batches.onHandQty,
          costPaise: batches.costPaise,
          salePricePaise: batches.salePricePaise,
        })
        .from(batches)
        .where(
          and(
            sql`${batches.medicineId} IN (${sql.join(
              medIds.map((id) => sql`${id}`),
              sql`, `
            )})`,
            sql`${batches.onHandQty} > 0`
          )
        )
        .orderBy(asc(batches.expiryDate), asc(batches.createdAt));

      const items = medRows.map((m) => {
        const medBatches = batchRows
          .filter((b) => b.medicineId === m.id)
          .map((b) => {
            const status = getBatchExpiryStatus(b.expiryDate, settings.expiryWarningDays, today);
            return {
              batchNo: b.batchNo,
              expiryDate: b.expiryDate,
              status,
              onHandQty: b.onHandQty,
              salePriceINR: formatINR(b.salePricePaise),
              ...(isAdmin ? { costINR: formatINR(b.costPaise) } : {}),
            };
          });
        const saleableQty = medBatches
          .filter((b) => b.status !== "expired")
          .reduce((s, b) => s + b.onHandQty, 0);

        return {
          name: m.name,
          strength: m.strength,
          category: m.category,
          manufacturer: m.manufacturer,
          unit: m.unit,
          gstRate: `${m.gstRate}%`,
          reorderLevel: m.reorderLevel,
          saleableQty,
          batches: medBatches,
        };
      });

      return { today, items };
    }

    case "get_store_alerts": {
      const limit = Math.min(20, Math.max(1, Number(args.limit ?? 10) || 10));
      const alerts = await getAlerts(db);
      return {
        today: alerts.today,
        warningDays: alerts.warningDays,
        counts: {
          expired: alerts.expired.length,
          nearExpiry: alerts.nearExpiry.length,
          lowStock: alerts.lowStock.length,
        },
        expired: alerts.expired.slice(0, limit).map((b) => ({
          medicine: `${b.medicineName} (${b.strength})`,
          batchNo: b.batchNo,
          expiryDate: b.expiryDate,
          onHandQty: b.onHandQty,
        })),
        nearExpiry: alerts.nearExpiry.slice(0, limit).map((b) => ({
          medicine: `${b.medicineName} (${b.strength})`,
          batchNo: b.batchNo,
          expiryDate: b.expiryDate,
          onHandQty: b.onHandQty,
        })),
        lowStock: alerts.lowStock.slice(0, limit).map((m) => ({
          medicine: `${m.medicineName} (${m.strength})`,
          category: m.category,
          saleableQty: m.saleableQty,
          reorderLevel: m.reorderLevel,
        })),
      };
    }

    case "lookup_invoices": {
      const q = String(args.query ?? "").trim();
      const limit = Math.min(15, Math.max(1, Number(args.limit ?? 5) || 5));
      const pattern = `%${q}%`;

      const conditions = [];
      if (!isAdmin) {
        conditions.push(eq(salesInvoices.createdBy, user.id));
      }
      if (q) {
        conditions.push(
          or(
            ilike(salesInvoices.invoiceNo, pattern),
            ilike(salesInvoices.customerName, pattern)
          )!
        );
      }

      const rows = await db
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
          createdById: salesInvoices.createdBy,
        })
        .from(salesInvoices)
        .where(conditions.length ? and(...conditions) : undefined)
        .orderBy(desc(salesInvoices.invoiceDate))
        .limit(limit);

      // Include line items if query narrowed to 1-2 specific bills
      const invoices = await Promise.all(
        rows.map(async (inv) => {
          const lineItems =
            rows.length <= 2
              ? await db
                  .select({
                    medicineName: medicines.name,
                    batchNo: batches.batchNo,
                    qty: saleItems.qty,
                    unitPricePaise: saleItems.unitPricePaise,
                    gstRate: saleItems.gstRate,
                    lineTotalPaise: saleItems.lineTotalPaise,
                  })
                  .from(saleItems)
                  .innerJoin(medicines, eq(saleItems.medicineId, medicines.id))
                  .innerJoin(batches, eq(saleItems.batchId, batches.id))
                  .where(eq(saleItems.saleId, inv.id))
              : undefined;

          return {
            invoiceNo: inv.invoiceNo,
            customerName: inv.customerName,
            invoiceDate: inv.invoiceDate.toISOString(),
            createdById: inv.createdById,
            subtotalINR: formatINR(inv.subtotalPaise),
            discountINR: formatINR(inv.discountPaise),
            cgstINR: formatINR(inv.cgstPaise),
            sgstINR: formatINR(inv.sgstPaise),
            totalINR: formatINR(inv.totalPaise),
            ...(lineItems
              ? {
                  items: lineItems.map((li) => ({
                    medicineName: li.medicineName,
                    batchNo: li.batchNo,
                    qty: li.qty,
                    gstRate: `${li.gstRate}%`,
                    unitPriceINR: formatINR(li.unitPricePaise),
                    lineTotalINR: formatINR(li.lineTotalPaise),
                  })),
                }
              : {}),
          };
        })
      );

      return { invoices };
    }

    case "get_store_summary": {
      const summary = await getDashboardSummary(db, user.role);
      return {
        today: summary.today,
        activeMedicines: summary.activeMedicines,
        todayInvoiceCount: summary.todayInvoiceCount,
        alertCounts: summary.alertCounts,
        expiryHorizon: summary.expiryHorizon,
        financials: summary.financials
          ? {
              todaySalesINR: formatINR(summary.financials.todaySalesPaise),
              monthSalesINR: formatINR(summary.financials.monthSalesPaise),
              monthInvoiceCount: summary.financials.monthInvoiceCount,
              monthPurchasesINR: formatINR(summary.financials.monthPurchasesPaise),
              monthPurchaseCount: summary.financials.monthPurchaseCount,
            }
          : null,
      };
    }

    default:
      return { error: `Unknown tool: ${name}` };
  }
}
