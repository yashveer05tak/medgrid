import { isExpiredIST, todayIST } from "./dates";

export interface FefoCandidateBatch {
  id: string;
  batchNo: string;
  expiryDate: string;
  onHandQty: number;
  salePricePaise: number;
}

export interface FefoAllocation {
  batchId: string;
  batchNo: string;
  expiryDate: string;
  qty: number;
  unitPricePaise: number;
}

export interface FefoResult {
  allocations: FefoAllocation[];
  allocatedQty: number;
  shortfallQty: number;
}

/**
 * Pure FEFO (First Expiry, First Out) allocator (FR-15).
 * Filters out expired or empty batches and allocates across earliest-expiring valid batches.
 */
export function allocateFEFO(
  batches: FefoCandidateBatch[],
  requestedQty: number,
  today: string = todayIST()
): FefoResult {
  if (requestedQty <= 0) {
    return { allocations: [], allocatedQty: 0, shortfallQty: 0 };
  }

  const valid = batches
    .filter((b) => b.onHandQty > 0 && !isExpiredIST(b.expiryDate, today))
    .sort((a, b) => {
      if (a.expiryDate !== b.expiryDate) return a.expiryDate.localeCompare(b.expiryDate);
      return a.batchNo.localeCompare(b.batchNo);
    });

  let remaining = requestedQty;
  const allocations: FefoAllocation[] = [];

  for (const batch of valid) {
    if (remaining <= 0) break;
    const take = Math.min(remaining, batch.onHandQty);
    allocations.push({
      batchId: batch.id,
      batchNo: batch.batchNo,
      expiryDate: batch.expiryDate,
      qty: take,
      unitPricePaise: batch.salePricePaise,
    });
    remaining -= take;
  }

  return {
    allocations,
    allocatedQty: requestedQty - remaining,
    shortfallQty: remaining,
  };
}
