export interface CatalogBatch {
  id: string;
  batchNo: string;
  expiryDate: string;
  onHandQty: number;
  salePricePaise: number;
  expiryStatus: "near_expiry" | "valid";
}

export interface CatalogMedicine {
  id: string;
  name: string;
  category: string;
  strength: string;
  manufacturer: string;
  unit: string;
  gstRate: number;
  reorderLevel: number;
  saleableQty: number;
  minExpiry: string | null;
  minSalePricePaise: number | null;
  batches: CatalogBatch[];
}

export interface CatalogSnapshot {
  today: string;
  warningDays: number;
  items: CatalogMedicine[];
  fetchedAt: number;
}

let cachedCatalog: CatalogSnapshot | null = null;
let inflightPromise: Promise<CatalogSnapshot> | null = null;
let catalogGeneration = 0;
const CATALOG_TTL_MS = 15_000;

export function getCachedCatalogSync(): CatalogSnapshot | null {
  return cachedCatalog;
}

export function invalidateCatalogCache(): void {
  catalogGeneration += 1;
  cachedCatalog = null;
  inflightPromise = null;
}

export async function fetchCatalog(force = false): Promise<CatalogSnapshot> {
  if (!force && cachedCatalog && Date.now() - cachedCatalog.fetchedAt < CATALOG_TTL_MS) {
    return cachedCatalog;
  }
  if (!force && inflightPromise) {
    return inflightPromise;
  }

  const reqGen = ++catalogGeneration;
  inflightPromise = fetch("/api/medicines/catalog", { cache: "no-store" })
    .then(async (res) => {
      if (!res.ok) throw new Error("Failed to load medicine catalog");
      const data = await res.json();
      const snapshot: CatalogSnapshot = {
        today: data.today,
        warningDays: data.warningDays,
        items: data.items ?? [],
        fetchedAt: Date.now(),
      };
      if (reqGen === catalogGeneration) {
        cachedCatalog = snapshot;
      }
      return snapshot;
    })
    .finally(() => {
      if (reqGen === catalogGeneration) {
        inflightPromise = null;
      }
    });

  return inflightPromise;
}
