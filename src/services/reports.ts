import { and, desc, eq, gte, lte, sql } from "drizzle-orm";
import type { DbClient } from "@/db";
import {
  batches,
  medicines,
  purchases,
  salesInvoices,
  stockMovements,
  storeSettings,
  suppliers,
  users,
} from "@/db/schema";
import { addDaysIST, formatDateIN, getBatchExpiryStatus, todayIST } from "@/lib/dates";

export async function getStoreSettings(db: DbClient) {
  const [settings] = await db.select().from(storeSettings).where(eq(storeSettings.id, 1)).limit(1);
  if (settings) return settings;
  const [inserted] = await db
    .insert(storeSettings)
    .values({ id: 1 })
    .onConflictDoNothing()
    .returning();
  if (inserted) return inserted;
  const [retry] = await db.select().from(storeSettings).where(eq(storeSettings.id, 1)).limit(1);
  return retry;
}

export async function getAlerts(db: DbClient) {
  const today = todayIST();
  const settings = await getStoreSettings(db);
  const warningDays = settings.expiryWarningDays;
  const warnLimit = addDaysIST(today, warningDays);

  const batchRows = await db
    .select({
      batchId: batches.id,
      batchNo: batches.batchNo,
      expiryDate: batches.expiryDate,
      onHandQty: batches.onHandQty,
      salePricePaise: batches.salePricePaise,
      medicineId: medicines.id,
      medicineName: medicines.name,
      category: medicines.category,
      strength: medicines.strength,
      unit: medicines.unit,
      medicineActive: medicines.active,
    })
    .from(batches)
    .innerJoin(medicines, eq(batches.medicineId, medicines.id))
    .where(sql`${batches.onHandQty} > 0`)
    .orderBy(batches.expiryDate);

  const expired: Array<(typeof batchRows)[number] & { status: "expired" }> = [];
  const nearExpiry: Array<(typeof batchRows)[number] & { status: "near_expiry" }> = [];

  for (const row of batchRows) {
    const status = getBatchExpiryStatus(row.expiryDate, warningDays, today);
    if (status === "expired") expired.push({ ...row, status });
    else if (status === "near_expiry") nearExpiry.push({ ...row, status });
  }

  // Low stock: active medicines whose total saleable qty <= reorder_level (FR-20)
  const medStockRows = await db.execute<{
    id: string;
    name: string;
    category: string;
    strength: string;
    unit: string;
    reorder_level: number;
    on_hand_qty: string;
    saleable_qty: string;
  }>(sql`
    SELECT
      m.id,
      m.name,
      m.category,
      m.strength,
      m.unit,
      m.reorder_level,
      COALESCE(SUM(b.on_hand_qty), 0)::text AS on_hand_qty,
      COALESCE(SUM(CASE WHEN b.expiry_date >= ${today} THEN b.on_hand_qty ELSE 0 END), 0)::text AS saleable_qty
    FROM medicines m
    LEFT JOIN batches b ON b.medicine_id = m.id
    WHERE m.active = true
    GROUP BY m.id
    HAVING COALESCE(SUM(CASE WHEN b.expiry_date >= ${today} THEN b.on_hand_qty ELSE 0 END), 0) <= m.reorder_level
    ORDER BY COALESCE(SUM(CASE WHEN b.expiry_date >= ${today} THEN b.on_hand_qty ELSE 0 END), 0) ASC, m.name ASC
  `);

  const lowStock = medStockRows.rows.map((r) => ({
    medicineId: r.id,
    medicineName: r.name,
    category: r.category,
    strength: r.strength,
    unit: r.unit,
    reorderLevel: r.reorder_level,
    onHandQty: Number(r.on_hand_qty),
    saleableQty: Number(r.saleable_qty),
  }));

  return {
    today,
    warningDays,
    warnLimit,
    expired,
    nearExpiry,
    lowStock,
  };
}

export async function getDashboardSummary(db: DbClient, role: "admin" | "staff") {
  const today = todayIST();
  const monthStart = `${today.slice(0, 7)}-01`;
  const sevenDaysAgo = addDaysIST(today, -6);
  const in30Days = addDaysIST(today, 30);
  const in90Days = addDaysIST(today, 90);

  const [
    alerts,
    todaySalesRes,
    medCountRes,
    expiryHorizonRes,
    recentInvoicesRes,
    monthSalesRes,
    monthPurchaseRes,
    dailySalesRes,
    dailyPurchaseRes,
  ] = await Promise.all([
    getAlerts(db),
    db
      .select({
        count: sql<string>`COUNT(*)::text`,
        totalPaise: sql<string>`COALESCE(SUM(${salesInvoices.totalPaise}), 0)::text`,
      })
      .from(salesInvoices)
      .where(sql`(${salesInvoices.invoiceDate} AT TIME ZONE 'Asia/Kolkata')::date = ${today}::date`),
    db
      .select({
        activeCount: sql<string>`COUNT(*) FILTER (WHERE ${medicines.active} = true)::text`,
      })
      .from(medicines),
    db.execute<{
      expired_units: string;
      expiring_30d_units: string;
      expiring_90d_units: string;
      healthy_units: string;
      total_units: string;
    }>(sql`
      SELECT
        COALESCE(SUM(CASE WHEN expiry_date < ${today} THEN on_hand_qty ELSE 0 END), 0)::text AS expired_units,
        COALESCE(SUM(CASE WHEN expiry_date >= ${today} AND expiry_date <= ${in30Days} THEN on_hand_qty ELSE 0 END), 0)::text AS expiring_30d_units,
        COALESCE(SUM(CASE WHEN expiry_date > ${in30Days} AND expiry_date <= ${in90Days} THEN on_hand_qty ELSE 0 END), 0)::text AS expiring_90d_units,
        COALESCE(SUM(CASE WHEN expiry_date > ${in90Days} THEN on_hand_qty ELSE 0 END), 0)::text AS healthy_units,
        COALESCE(SUM(on_hand_qty), 0)::text AS total_units
      FROM batches
      WHERE on_hand_qty > 0
    `),
    db
      .select({
        id: salesInvoices.id,
        invoiceNo: salesInvoices.invoiceNo,
        customerName: salesInvoices.customerName,
        invoiceDate: salesInvoices.invoiceDate,
        totalPaise: salesInvoices.totalPaise,
      })
      .from(salesInvoices)
      .orderBy(desc(salesInvoices.invoiceDate))
      .limit(5),
    role === "admin"
      ? db
          .select({
            totalPaise: sql<string>`COALESCE(SUM(${salesInvoices.totalPaise}), 0)::text`,
            count: sql<string>`COUNT(*)::text`,
          })
          .from(salesInvoices)
          .where(sql`(${salesInvoices.invoiceDate} AT TIME ZONE 'Asia/Kolkata')::date >= ${monthStart}::date`)
      : Promise.resolve([]),
    role === "admin"
      ? db
          .select({
            totalPaise: sql<string>`COALESCE(SUM(${purchases.totalPaise}), 0)::text`,
            count: sql<string>`COUNT(*)::text`,
          })
          .from(purchases)
          .where(gte(purchases.purchaseDate, monthStart))
      : Promise.resolve([]),
    db.execute<{ day: string; total_paise: string; cnt: string }>(sql`
      SELECT
        ((${salesInvoices.invoiceDate} AT TIME ZONE 'Asia/Kolkata')::date)::text AS day,
        COALESCE(SUM(${salesInvoices.totalPaise}), 0)::text AS total_paise,
        COUNT(*)::text AS cnt
      FROM sales_invoices
      WHERE (${salesInvoices.invoiceDate} AT TIME ZONE 'Asia/Kolkata')::date >= ${sevenDaysAgo}::date
      GROUP BY 1
      ORDER BY 1 ASC
    `),
    role === "admin"
      ? db.execute<{ day: string; total_paise: string }>(sql`
          SELECT
            purchase_date::text AS day,
            COALESCE(SUM(total_paise), 0)::text AS total_paise
          FROM purchases
          WHERE purchase_date >= ${sevenDaysAgo}
          GROUP BY 1
          ORDER BY 1 ASC
        `)
      : Promise.resolve({ rows: [] as Array<{ day: string; total_paise: string }> }),
  ]);

  const todaySalesRow = todaySalesRes[0];
  const medCountRow = medCountRes[0];
  const horizonRow = expiryHorizonRes.rows[0];

  const salesByDay = new Map(
    dailySalesRes.rows.map((r) => [r.day.slice(0, 10), { totalPaise: Number(r.total_paise), count: Number(r.cnt) }])
  );
  const purchasesByDay = new Map(
    dailyPurchaseRes.rows.map((r) => [r.day.slice(0, 10), Number(r.total_paise)])
  );

  const dailySeries = Array.from({ length: 7 }, (_, i) => {
    const day = addDaysIST(sevenDaysAgo, i);
    const s = salesByDay.get(day);
    return {
      date: day,
      label: formatDateIN(day).slice(0, 6),
      invoiceCount: s?.count ?? 0,
      salesPaise: role === "admin" ? (s?.totalPaise ?? 0) : null,
      purchasesPaise: role === "admin" ? (purchasesByDay.get(day) ?? 0) : null,
    };
  });

  const base = {
    today,
    activeMedicines: Number(medCountRow?.activeCount ?? 0),
    todayInvoiceCount: Number(todaySalesRow?.count ?? 0),
    expiryHorizon: {
      expiredUnits: Number(horizonRow?.expired_units ?? 0),
      expiring30dUnits: Number(horizonRow?.expiring_30d_units ?? 0),
      expiring90dUnits: Number(horizonRow?.expiring_90d_units ?? 0),
      healthyUnits: Number(horizonRow?.healthy_units ?? 0),
      totalUnits: Number(horizonRow?.total_units ?? 0),
    },
    dailySeries,
    recentInvoices: recentInvoicesRes.map((inv) => ({
      id: inv.id,
      invoiceNo: inv.invoiceNo,
      customerName: inv.customerName,
      invoiceDate: inv.invoiceDate.toISOString(),
      totalPaise: role === "admin" ? inv.totalPaise : null,
    })),
    alertCounts: {
      expired: alerts.expired.length,
      nearExpiry: alerts.nearExpiry.length,
      lowStock: alerts.lowStock.length,
    },
    recentAlerts: {
      expired: alerts.expired.slice(0, 5),
      nearExpiry: alerts.nearExpiry.slice(0, 5),
      lowStock: alerts.lowStock.slice(0, 5),
    },
  };

  if (role !== "admin") {
    // FR-23: Restrict financial totals to administrators
    return { ...base, financials: null };
  }

  const monthSalesRow = monthSalesRes[0];
  const monthPurchaseRow = monthPurchaseRes[0];

  return {
    ...base,
    financials: {
      todaySalesPaise: Number(todaySalesRow?.totalPaise ?? 0),
      monthSalesPaise: Number(monthSalesRow?.totalPaise ?? 0),
      monthInvoiceCount: Number(monthSalesRow?.count ?? 0),
      monthPurchasesPaise: Number(monthPurchaseRow?.totalPaise ?? 0),
      monthPurchaseCount: Number(monthPurchaseRow?.count ?? 0),
    },
  };
}

export async function getSalesReport(db: DbClient, from?: string, to?: string) {
  const conditions = [];
  if (from) conditions.push(sql`(${salesInvoices.invoiceDate} AT TIME ZONE 'Asia/Kolkata')::date >= ${from}::date`);
  if (to) conditions.push(sql`(${salesInvoices.invoiceDate} AT TIME ZONE 'Asia/Kolkata')::date <= ${to}::date`);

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
      createdByName: users.name,
    })
    .from(salesInvoices)
    .innerJoin(users, eq(salesInvoices.createdBy, users.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(salesInvoices.invoiceDate));

  return rows;
}

export async function getPurchasesReport(db: DbClient, from?: string, to?: string) {
  const conditions = [];
  if (from) conditions.push(gte(purchases.purchaseDate, from));
  if (to) conditions.push(lte(purchases.purchaseDate, to));

  return db
    .select({
      id: purchases.id,
      receiptRef: purchases.receiptRef,
      purchaseDate: purchases.purchaseDate,
      supplierName: suppliers.name,
      subtotalPaise: purchases.subtotalPaise,
      taxPaise: purchases.taxPaise,
      totalPaise: purchases.totalPaise,
      createdByName: users.name,
    })
    .from(purchases)
    .innerJoin(suppliers, eq(purchases.supplierId, suppliers.id))
    .innerJoin(users, eq(purchases.createdBy, users.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(purchases.purchaseDate), desc(purchases.createdAt));
}

export async function getInventoryReport(db: DbClient) {
  const today = todayIST();
  const res = await db.execute<{
    id: string;
    name: string;
    category: string;
    strength: string;
    manufacturer: string;
    unit: string;
    gst_rate: number;
    reorder_level: number;
    active: boolean;
    on_hand_qty: string;
    saleable_qty: string;
    stock_value_paise: string;
  }>(sql`
    SELECT
      m.id,
      m.name,
      m.category,
      m.strength,
      m.manufacturer,
      m.unit,
      m.gst_rate,
      m.reorder_level,
      m.active,
      COALESCE(SUM(b.on_hand_qty), 0)::text AS on_hand_qty,
      COALESCE(SUM(CASE WHEN m.active = true AND b.expiry_date >= ${today} THEN b.on_hand_qty ELSE 0 END), 0)::text AS saleable_qty,
      COALESCE(SUM(b.on_hand_qty * b.cost_paise), 0)::text AS stock_value_paise
    FROM medicines m
    LEFT JOIN batches b ON b.medicine_id = m.id
    GROUP BY m.id
    ORDER BY m.name ASC
  `);

  return res.rows.map((r) => ({
    id: r.id,
    name: r.name,
    category: r.category,
    strength: r.strength,
    manufacturer: r.manufacturer,
    unit: r.unit,
    gstRate: r.gst_rate,
    reorderLevel: r.reorder_level,
    active: r.active,
    onHandQty: Number(r.on_hand_qty),
    saleableQty: Number(r.saleable_qty),
    stockValuePaise: Number(r.stock_value_paise),
  }));
}

export async function getMovementsReport(db: DbClient, from?: string, to?: string) {
  const conditions = [];
  if (from) conditions.push(sql`(${stockMovements.createdAt} AT TIME ZONE 'Asia/Kolkata')::date >= ${from}::date`);
  if (to) conditions.push(sql`(${stockMovements.createdAt} AT TIME ZONE 'Asia/Kolkata')::date <= ${to}::date`);

  return db
    .select({
      id: stockMovements.id,
      createdAt: stockMovements.createdAt,
      medicineName: medicines.name,
      batchNo: batches.batchNo,
      deltaQty: stockMovements.deltaQty,
      sourceType: stockMovements.sourceType,
      reason: stockMovements.reason,
      actorName: users.name,
    })
    .from(stockMovements)
    .innerJoin(batches, eq(stockMovements.batchId, batches.id))
    .innerJoin(medicines, eq(batches.medicineId, medicines.id))
    .innerJoin(users, eq(stockMovements.actorId, users.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(stockMovements.createdAt))
    .limit(500);
}
