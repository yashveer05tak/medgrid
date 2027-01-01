import { eq } from "drizzle-orm";
import type { DbClient } from "@/db";
import { batches, stockMovements } from "@/db/schema";
import { ServiceError } from "./errors";

export interface AdjustmentInput {
  batchId: string;
  deltaQty: number;
  reason: string;
  actorId: string;
}

export async function createStockAdjustment(db: DbClient, input: AdjustmentInput) {
  return db.transaction(async (tx) => {
    const [batch] = await tx
      .select()
      .from(batches)
      .where(eq(batches.id, input.batchId))
      .for("update")
      .limit(1);

    if (!batch) {
      throw new ServiceError("Batch not found", 404);
    }

    const nextQty = batch.onHandQty + input.deltaQty;
    if (nextQty < 0) {
      throw new ServiceError(
        `Adjustment would make stock negative (current: ${batch.onHandQty}, delta: ${input.deltaQty})`,
        409
      );
    }

    const [updated] = await tx
      .update(batches)
      .set({ onHandQty: nextQty })
      .where(eq(batches.id, batch.id))
      .returning();

    const [movement] = await tx
      .insert(stockMovements)
      .values({
        batchId: batch.id,
        deltaQty: input.deltaQty,
        sourceType: "adjustment",
        sourceId: null,
        reason: input.reason.trim(),
        actorId: input.actorId,
      })
      .returning();

    return { batch: updated, movement };
  });
}
