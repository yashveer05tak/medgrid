import { asc, eq, inArray, sql } from "drizzle-orm";
import type { DbClient } from "@/db";
import {
  batches,
  medicines,
  saleItems,
  salesInvoices,
  stockMovements,
} from "@/db/schema";
import { isExpiredIST, todayIST } from "@/lib/dates";
import { computeInvoiceTotals } from "@/lib/money";
import { ServiceError } from "./errors";

export interface SaleLineRequest {
  medicineId: string;
  batchId: string;
  qty: number;
}

export interface ConfirmSaleInput {
  requestRef: string;
  customerName: string;
  discountPercent: number;
  items: SaleLineRequest[];
  actorId: string;
}

export async function confirmSale(db: DbClient, input: ConfirmSaleInput) {
  const today = todayIST();
  const requestRef = input.requestRef.trim();

  return db.transaction(async (tx) => {
    // 1. Idempotency check (FR-18, TC-04)
    const [existing] = await tx
      .select()
      .from(salesInvoices)
      .where(eq(salesInvoices.requestRef, requestRef))
      .limit(1);

    if (existing) {
      return { duplicate: true, invoice: existing };
    }

    // 2. Aggregate requested qty per batch & lock in deterministic ascending ID order (prevents deadlocks)
    const qtyByBatch = new Map<string, number>();
    for (const item of input.items) {
      qtyByBatch.set(item.batchId, (qtyByBatch.get(item.batchId) ?? 0) + item.qty);
    }
    const sortedBatchIds = Array.from(qtyByBatch.keys()).sort();

    const lockedBatches = await tx
      .select()
      .from(batches)
      .where(inArray(batches.id, sortedBatchIds))
      .orderBy(asc(batches.id))
      .for("update");

    if (lockedBatches.length !== sortedBatchIds.length) {
      throw new ServiceError("One or more selected batches do not exist", 404);
    }

    const batchMap = new Map(lockedBatches.map((b) => [b.id, b]));
    const medIds = Array.from(new Set(lockedBatches.map((b) => b.medicineId)));
    const medRows = await tx.select().from(medicines).where(inArray(medicines.id, medIds));
    const medMap = new Map(medRows.map((m) => [m.id, m]));

    // 3. Re-validate all constraints inside lock (FR-16, TC-04, TC-05)
    for (const item of input.items) {
      const batch = batchMap.get(item.batchId);
      if (!batch || batch.medicineId !== item.medicineId) {
        throw new ServiceError("Batch does not match medicine", 400);
      }
      const med = medMap.get(batch.medicineId);
      if (!med || !med.active) {
        throw new ServiceError(`Medicine ${med?.name ?? item.medicineId} is inactive`, 409);
      }
      if (isExpiredIST(batch.expiryDate, today)) {
        throw new ServiceError(
          `Batch ${batch.batchNo} of ${med.name} expired on ${batch.expiryDate}`,
          409
        );
      }
    }

    for (const [batchId, neededQty] of qtyByBatch.entries()) {
      const batch = batchMap.get(batchId)!;
      const med = medMap.get(batch.medicineId)!;
      if (batch.onHandQty < neededQty) {
        throw new ServiceError(
          `Insufficient stock for ${med.name} (Batch ${batch.batchNo}): available ${batch.onHandQty}, requested ${neededQty}`,
          409
        );
      }
    }

    // 4. Server-side GST & total calculation (FR-17)
    const calcInput = input.items.map((item) => {
      const batch = batchMap.get(item.batchId)!;
      const med = medMap.get(batch.medicineId)!;
      return {
        qty: item.qty,
        unitPricePaise: batch.salePricePaise,
        gstRate: med.gstRate,
      };
    });

    const totals = computeInvoiceTotals(calcInput, input.discountPercent);

    // 5. Generate unique sequential invoice number
    const seqRes = await tx.execute<{ seq: string }>(
      sql`SELECT nextval('sales_invoice_seq')::text AS seq`
    );
    const seqNum = seqRes.rows[0]?.seq;
    if (!seqNum) {
      throw new ServiceError("Failed to generate invoice sequence number", 500);
    }
    const year = today.slice(0, 4);
    const invoiceNo = `SM-${year}-${seqNum.padStart(5, "0")}`;

    const [createdInvoice] = await tx
      .insert(salesInvoices)
      .values({
        invoiceNo,
        requestRef,
        customerName: input.customerName.trim() || "Walk-in Customer",
        subtotalPaise: totals.subtotalPaise,
        discountPercent: String(input.discountPercent),
        discountPaise: totals.discountPaise,
        cgstPaise: totals.cgstPaise,
        sgstPaise: totals.sgstPaise,
        totalPaise: totals.totalPaise,
        createdBy: input.actorId,
      })
      .returning();

    // 6. Decrement batches, insert sale_items & signed stock_movements
    for (const [batchId, decrementQty] of qtyByBatch.entries()) {
      const batch = batchMap.get(batchId)!;
      await tx
        .update(batches)
        .set({ onHandQty: batch.onHandQty - decrementQty })
        .where(eq(batches.id, batchId));
    }

    for (let i = 0; i < input.items.length; i++) {
      const item = input.items[i];
      const batch = batchMap.get(item.batchId)!;
      const med = medMap.get(batch.medicineId)!;
      const line = totals.lines[i];

      await tx.insert(saleItems).values({
        saleId: createdInvoice.id,
        medicineId: item.medicineId,
        batchId: item.batchId,
        qty: item.qty,
        unitPricePaise: batch.salePricePaise,
        gstRate: med.gstRate,
        taxablePaise: line.taxablePaise,
        cgstPaise: line.cgstPaise,
        sgstPaise: line.sgstPaise,
        lineTotalPaise: line.lineTotalPaise,
      });

      await tx.insert(stockMovements).values({
        batchId: item.batchId,
        deltaQty: -item.qty,
        sourceType: "sale",
        sourceId: createdInvoice.id,
        reason: `Invoice ${invoiceNo}`,
        actorId: input.actorId,
      });
    }

    return { duplicate: false, invoice: createdInvoice };
  });
}
