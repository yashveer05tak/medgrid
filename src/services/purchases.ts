import { and, eq } from "drizzle-orm";
import type { DbClient } from "@/db";
import {
  batches,
  medicines,
  purchaseItems,
  purchases,
  stockMovements,
  suppliers,
} from "@/db/schema";
import { ServiceError } from "./errors";

export interface PurchaseLineInput {
  medicineId: string;
  batchNo: string;
  expiryDate: string;
  qty: number;
  costPaise: number;
  salePricePaise: number;
}

export interface ConfirmPurchaseInput {
  supplierId: string;
  receiptRef: string;
  requestRef: string;
  purchaseDate: string;
  items: PurchaseLineInput[];
  actorId: string;
}

export async function confirmPurchase(db: DbClient, input: ConfirmPurchaseInput) {
  const requestRef = input.requestRef.trim();
  return db.transaction(async (tx) => {
    // 1. Idempotency check (FR-13, TC-03)
    const [existing] = await tx
      .select()
      .from(purchases)
      .where(eq(purchases.requestRef, requestRef))
      .limit(1);

    if (existing) {
      return { duplicate: true, purchase: existing };
    }

    // 2. Verify supplier
    const [supplier] = await tx
      .select()
      .from(suppliers)
      .where(eq(suppliers.id, input.supplierId))
      .limit(1);

    if (!supplier || !supplier.active) {
      throw new ServiceError("Selected supplier is missing or inactive", 400);
    }

    let subtotalPaise = 0;
    let taxPaise = 0;
    const preparedLines: Array<{
      medicineId: string;
      batchId: string;
      qty: number;
      unitCostPaise: number;
      gstRate: number;
      lineTaxPaise: number;
      lineTotalPaise: number;
    }> = [];

    // 3. Process each line atomically
    for (const line of input.items) {
      const [med] = await tx
        .select()
        .from(medicines)
        .where(eq(medicines.id, line.medicineId))
        .limit(1);

      if (!med) {
        throw new ServiceError(`Medicine ${line.medicineId} not found`, 404);
      }
      if (!med.active) {
        throw new ServiceError(`Medicine ${med.name} is inactive and cannot receive stock`, 409);
      }

      const normalizedBatchNo = line.batchNo.trim();
      const [existingBatch] = await tx
        .select()
        .from(batches)
        .where(
          and(
            eq(batches.medicineId, line.medicineId),
            eq(batches.batchNo, normalizedBatchNo)
          )
        )
        .for("update")
        .limit(1);

      let batchId: string;
      if (existingBatch) {
        // FR-06: Reject conflicting batch metadata
        if (
          existingBatch.expiryDate !== line.expiryDate ||
          existingBatch.costPaise !== line.costPaise ||
          existingBatch.salePricePaise !== line.salePricePaise
        ) {
          throw new ServiceError(
            `Batch metadata conflict for ${med.name} (${normalizedBatchNo}). Expiry, cost, and selling price must match existing batch.`,
            409
          );
        }
        await tx
          .update(batches)
          .set({ onHandQty: existingBatch.onHandQty + line.qty })
          .where(eq(batches.id, existingBatch.id));
        batchId = existingBatch.id;
      } else {
        const [insertedBatch] = await tx
          .insert(batches)
          .values({
            medicineId: line.medicineId,
            batchNo: normalizedBatchNo,
            expiryDate: line.expiryDate,
            onHandQty: line.qty,
            costPaise: line.costPaise,
            salePricePaise: line.salePricePaise,
          })
          .returning();
        batchId = insertedBatch.id;
      }

      const lineBase = line.qty * line.costPaise;
      const lineTax = Math.round((lineBase * med.gstRate) / 100);
      const lineTotal = lineBase + lineTax;

      subtotalPaise += lineBase;
      taxPaise += lineTax;

      preparedLines.push({
        medicineId: line.medicineId,
        batchId,
        qty: line.qty,
        unitCostPaise: line.costPaise,
        gstRate: med.gstRate,
        lineTaxPaise: lineTax,
        lineTotalPaise: lineTotal,
      });
    }

    const totalPaise = subtotalPaise + taxPaise;

    const [createdPurchase] = await tx
      .insert(purchases)
      .values({
        supplierId: input.supplierId,
        receiptRef: input.receiptRef.trim(),
        requestRef,
        purchaseDate: input.purchaseDate,
        subtotalPaise,
        taxPaise,
        totalPaise,
        createdBy: input.actorId,
      })
      .returning();

    for (const pl of preparedLines) {
      await tx.insert(purchaseItems).values({
        purchaseId: createdPurchase.id,
        medicineId: pl.medicineId,
        batchId: pl.batchId,
        qty: pl.qty,
        unitCostPaise: pl.unitCostPaise,
        gstRate: pl.gstRate,
        lineTaxPaise: pl.lineTaxPaise,
        lineTotalPaise: pl.lineTotalPaise,
      });

      await tx.insert(stockMovements).values({
        batchId: pl.batchId,
        deltaQty: pl.qty,
        sourceType: "purchase",
        sourceId: createdPurchase.id,
        reason: `Purchase receipt ${input.receiptRef.trim()}`,
        actorId: input.actorId,
      });
    }

    return { duplicate: false, purchase: createdPurchase };
  });
}
