import { describe, expect, it, afterAll } from "vitest";
import { eq, sql } from "drizzle-orm";
import { db, getPool } from "../src/db";
import { batches, medicines, suppliers, users } from "../src/db/schema";
import { addDaysIST, todayIST } from "../src/lib/dates";
import { confirmPurchase } from "../src/services/purchases";
import { confirmSale } from "../src/services/sales";
import { createStockAdjustment } from "../src/services/adjustments";
import { getAlerts } from "../src/services/reports";

const hasDb = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDb)("SRS Acceptance Integration Tests (TC-02 to TC-07)", () => {
  const testRunId = Date.now().toString(36);
  let medId: string;
  let supplierId: string;
  let adminId: string;

  afterAll(async () => {
    await getPool().end();
  });

  it("TC-02 / TC-03: creates medicine, rejects conflicting batch metadata, and confirms idempotent purchase", async () => {
    const [admin] = await db
      .select()
      .from(users)
      .where(eq(users.role, "admin"))
      .limit(1);
    expect(admin).toBeTruthy();
    adminId = admin.id;

    const [sup] = await db
      .select()
      .from(suppliers)
      .where(eq(suppliers.active, true))
      .limit(1);
    expect(sup).toBeTruthy();
    supplierId = sup.id;

    const [med] = await db
      .insert(medicines)
      .values({
        name: `TestMed-${testRunId}`,
        category: "Analgesic",
        strength: "500 mg",
        manufacturer: "TestLabs",
        unit: "Strip",
        gstRate: 12,
        reorderLevel: 12,
      })
      .returning();
    medId = med.id;

    const futureExpiry = addDaysIST(todayIST(), 180);
    const reqRef = `test-pur-${testRunId}`;

    const p1 = await confirmPurchase(db, {
      supplierId,
      receiptRef: `RCPT-${testRunId}`,
      requestRef: reqRef,
      purchaseDate: todayIST(),
      items: [
        {
          medicineId: medId,
          batchNo: "TB-01",
          expiryDate: futureExpiry,
          qty: 5,
          costPaise: 1000,
          salePricePaise: 1500,
        },
      ],
      actorId: adminId,
    });
    expect(p1.duplicate).toBe(false);

    // Retry same requestRef -> idempotent, stock stays 5
    const p1Retry = await confirmPurchase(db, {
      supplierId,
      receiptRef: `RCPT-${testRunId}`,
      requestRef: reqRef,
      purchaseDate: todayIST(),
      items: [
        {
          medicineId: medId,
          batchNo: "TB-01",
          expiryDate: futureExpiry,
          qty: 5,
          costPaise: 1000,
          salePricePaise: 1500,
        },
      ],
      actorId: adminId,
    });
    expect(p1Retry.duplicate).toBe(true);

    // Top up 10 units with matching metadata -> balance becomes 15 (TC-03)
    await confirmPurchase(db, {
      supplierId,
      receiptRef: `RCPT-${testRunId}-2`,
      requestRef: `test-pur-2-${testRunId}`,
      purchaseDate: todayIST(),
      items: [
        {
          medicineId: medId,
          batchNo: "TB-01",
          expiryDate: futureExpiry,
          qty: 10,
          costPaise: 1000,
          salePricePaise: 1500,
        },
      ],
      actorId: adminId,
    });

    const [batch] = await db
      .select()
      .from(batches)
      .where(eq(batches.medicineId, medId))
      .limit(1);
    expect(batch.onHandQty).toBe(15);

    // Conflicting batch metadata -> rejected (FR-06)
    await expect(
      confirmPurchase(db, {
        supplierId,
        receiptRef: `RCPT-${testRunId}-3`,
        requestRef: `test-pur-conflict-${testRunId}`,
        purchaseDate: todayIST(),
        items: [
          {
            medicineId: medId,
            batchNo: "TB-01",
            expiryDate: futureExpiry,
            qty: 5,
            costPaise: 9999, // conflicting cost
            salePricePaise: 1500,
          },
        ],
        actorId: adminId,
      })
    ).rejects.toThrow(/conflict/i);
  });

  it("TC-04 / TC-05 / TC-06 / TC-07: sells 3 units, triggers reorder at 12, and prevents concurrent overselling of last unit", async () => {
    const [batch] = await db
      .select()
      .from(batches)
      .where(eq(batches.medicineId, medId))
      .limit(1);

    // Sell 3 units from 15 -> 12 (TC-04)
    const sale1 = await confirmSale(db, {
      requestRef: `test-sale-1-${testRunId}`,
      customerName: "Test Patient",
      discountPercent: 0,
      items: [{ medicineId: medId, batchId: batch.id, qty: 3 }],
      actorId: adminId,
    });
    expect(sale1.duplicate).toBe(false);

    const [afterSale1] = await db.select().from(batches).where(eq(batches.id, batch.id));
    expect(afterSale1.onHandQty).toBe(12);

    // TC-06: reorderLevel is 12 and saleable is 12 -> appears in lowStock alerts
    const alerts = await getAlerts(db);
    expect(alerts.lowStock.some((m) => m.medicineId === medId)).toBe(true);

    // Adjust down by 11 -> 1 unit left
    await createStockAdjustment(db, {
      batchId: batch.id,
      deltaQty: -11,
      reason: "Test reduction to 1 unit for TC-05",
      actorId: adminId,
    });

    // TC-05: Two concurrent sales request the last available unit; only ONE can commit
    const results = await Promise.allSettled([
      confirmSale(db, {
        requestRef: `test-race-a-${testRunId}`,
        customerName: "Race A",
        discountPercent: 0,
        items: [{ medicineId: medId, batchId: batch.id, qty: 1 }],
        actorId: adminId,
      }),
      confirmSale(db, {
        requestRef: `test-race-b-${testRunId}`,
        customerName: "Race B",
        discountPercent: 0,
        items: [{ medicineId: medId, batchId: batch.id, qty: 1 }],
        actorId: adminId,
      }),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);

    const [finalBatch] = await db.select().from(batches).where(eq(batches.id, batch.id));
    expect(finalBatch.onHandQty).toBe(0);

    // TC-07: Ledger reconciliation check
    const mismatch = await db.execute<{ batch_id: string }>(sql`
      SELECT b.id AS batch_id
      FROM batches b
      LEFT JOIN stock_movements sm ON sm.batch_id = b.id
      WHERE b.id = ${batch.id}
      GROUP BY b.id, b.on_hand_qty
      HAVING b.on_hand_qty <> COALESCE(SUM(sm.delta_qty), 0)
    `);
    expect(mismatch.rows).toHaveLength(0);
  });
});
