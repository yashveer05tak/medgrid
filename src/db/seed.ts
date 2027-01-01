import { eq, sql } from "drizzle-orm";
import { db, getPool } from "./index";
import {
  batches,
  medicines,
  storeSettings,
  suppliers,
  users,
} from "./schema";
import { hashPassword } from "../lib/auth";
import { addDaysIST, todayIST } from "../lib/dates";
import { confirmPurchase } from "../services/purchases";
import { confirmSale } from "../services/sales";

async function main() {
  console.log("Seeding Medgrid ERP database...");

  // 1. Store settings
  await db
    .insert(storeSettings)
    .values({
      id: 1,
      storeName: "Medgrid",
      address: "14, Station Road, Near Jalori Gate, Jodhpur, Rajasthan 342001",
      phone: "+91 291 264 1122",
      gstin: "08AABCS1429B1Z5",
      dlNumber: "RJ-JOD-2026-00412",
      expiryWarningDays: 30,
    })
    .onConflictDoNothing();

  // 2. Demo Users (Admin, Staff & Customer)
  const adminHash = await hashPassword("Admin@123");
  const staffHash = await hashPassword("Staff@123");
  const customerHash = await hashPassword("Customer@123");

  const [existingAdmin] = await db
    .select()
    .from(users)
    .where(eq(users.email, "admin@medgrid.in"))
    .limit(1);

  if (existingAdmin) {
    console.log("Seed already present (admin@medgrid.in exists). Skipping duplicate seed.");
    await getPool().end();
    return;
  }

  const [adminUser] = await db
    .insert(users)
    .values({
      name: "Yashveer Tak",
      email: "admin@medgrid.in",
      passwordHash: adminHash,
      role: "admin",
      active: true,
    })
    .returning();

  const [staffUser] = await db
    .insert(users)
    .values({
      name: "Nikhil Kachhawaha",
      email: "staff@medgrid.in",
      passwordHash: staffHash,
      role: "staff",
      phone: "+91 98290 11223",
      active: true,
    })
    .returning();

  await db
    .insert(users)
    .values({
      name: "Rohan Sharma",
      email: "customer@medgrid.in",
      passwordHash: customerHash,
      role: "customer",
      phone: "+91 98765 43210",
      addressLine: "42, Shastri Nagar, Near Residency Road",
      city: "Jodhpur",
      state: "Rajasthan",
      pincode: "342003",
      active: true,
    });

  // 3. Suppliers
  const supplierRows = await db
    .insert(suppliers)
    .values([
      {
        name: "Marwar Pharma Distributors",
        contactPerson: "Ramesh Rathore",
        phone: "+91 98290 44110",
        email: "orders@marwarpharma.in",
        address: "Basni Phase II, Jodhpur, RJ",
        gstin: "08AAAFM2211C1Z2",
      },
      {
        name: "Rajasthan Medico Agencies",
        contactPerson: "Sunil Gehlot",
        phone: "+91 94141 33221",
        email: "sales@rajmedico.in",
        address: "Sardarpura C Road, Jodhpur, RJ",
        gstin: "08AABCR8821D1Z8",
      },
      {
        name: "Sunline Healthcare Wholesale",
        contactPerson: "Kavita Sharma",
        phone: "+91 97990 11882",
        email: "dispatch@sunlinehealth.in",
        address: "MIA Industrial Area, Jaipur, RJ",
        gstin: "08AADCS4401E1Z4",
      },
      {
        name: "Apex LifeSciences Depot",
        contactPerson: "Vikram Singh",
        phone: "+91 99281 77665",
        email: "depot@apexlifesciences.in",
        address: "Shastri Nagar, Jodhpur, RJ",
        gstin: "08AAECA9091F1Z1",
      },
    ])
    .returning();

  // 4. Medicines (realistic Indian pharmacy catalog)
  const medCatalog: Array<{
    name: string;
    category: string;
    strength: string;
    manufacturer: string;
    unit: string;
    gstRate: 0 | 5 | 12 | 18;
    reorderLevel: number;
  }> = [
    { name: "Dolo 650", category: "Analgesic", strength: "650 mg", manufacturer: "Micro Labs", unit: "Strip of 15", gstRate: 12, reorderLevel: 20 },
    { name: "Crocin Advance", category: "Analgesic", strength: "500 mg", manufacturer: "Haleon", unit: "Strip of 20", gstRate: 12, reorderLevel: 15 },
    { name: "Augmentin 625 Duo", category: "Antibiotic", strength: "625 mg", manufacturer: "GSK", unit: "Strip of 10", gstRate: 12, reorderLevel: 12 },
    { name: "Azithral 500", category: "Antibiotic", strength: "500 mg", manufacturer: "Alembic", unit: "Strip of 5", gstRate: 12, reorderLevel: 15 },
    { name: "Pan-D", category: "Gastro", strength: "40 mg + 30 mg", manufacturer: "Alkem", unit: "Strip of 15", gstRate: 12, reorderLevel: 20 },
    { name: "Pan 40", category: "Gastro", strength: "40 mg", manufacturer: "Alkem", unit: "Strip of 15", gstRate: 12, reorderLevel: 15 },
    { name: "Ecosprin 75", category: "Cardiac", strength: "75 mg", manufacturer: "USV", unit: "Strip of 14", gstRate: 12, reorderLevel: 20 },
    { name: "Telma 40", category: "Cardiac", strength: "40 mg", manufacturer: "Glenmark", unit: "Strip of 15", gstRate: 12, reorderLevel: 12 },
    { name: "Glycomet-GP 1", category: "Diabetes", strength: "500 mg + 1 mg", manufacturer: "USV", unit: "Strip of 15", gstRate: 5, reorderLevel: 15 },
    { name: "Janumet 50/500", category: "Diabetes", strength: "50/500 mg", manufacturer: "MSD", unit: "Strip of 15", gstRate: 5, reorderLevel: 10 },
    { name: "Allegra 120", category: "Antihistamine", strength: "120 mg", manufacturer: "Sanofi", unit: "Strip of 10", gstRate: 12, reorderLevel: 12 },
    { name: "Montair LC", category: "Respiratory", strength: "10 mg + 5 mg", manufacturer: "Cipla", unit: "Strip of 15", gstRate: 12, reorderLevel: 15 },
    { name: "Asthalin Inhaler", category: "Respiratory", strength: "100 mcg", manufacturer: "Cipla", unit: "Canister", gstRate: 12, reorderLevel: 8 },
    { name: "Budecort 200 Inhaler", category: "Respiratory", strength: "200 mcg", manufacturer: "Cipla", unit: "Canister", gstRate: 12, reorderLevel: 6 },
    { name: "Benadryl Cough Formula", category: "Syrup", strength: "150 ml", manufacturer: "JNTL", unit: "Bottle", gstRate: 12, reorderLevel: 10 },
    { name: "Ascoril LS Syrup", category: "Syrup", strength: "100 ml", manufacturer: "Glenmark", unit: "Bottle", gstRate: 12, reorderLevel: 10 },
    { name: "Digene Gel Mint", category: "Gastro", strength: "200 ml", manufacturer: "Abbott", unit: "Bottle", gstRate: 12, reorderLevel: 10 },
    { name: "Electral ORS", category: "Electrolyte", strength: "21.8 g", manufacturer: "FDC", unit: "Sachet", gstRate: 5, reorderLevel: 30 },
    { name: "Shelcal 500", category: "Supplement", strength: "500 mg", manufacturer: "Torrent", unit: "Strip of 15", gstRate: 12, reorderLevel: 15 },
    { name: "Neurobion Forte", category: "Supplement", strength: "B-Complex", manufacturer: "P&G Health", unit: "Strip of 30", gstRate: 18, reorderLevel: 15 },
    { name: "Limcee 500", category: "Supplement", strength: "500 mg", manufacturer: "Abbott", unit: "Strip of 15", gstRate: 12, reorderLevel: 20 },
    { name: "Volini Spray", category: "Topical", strength: "60 g", manufacturer: "Sun Pharma", unit: "Can", gstRate: 12, reorderLevel: 10 },
    { name: "Betadine Ointment", category: "Topical", strength: "20 g", manufacturer: "Win-Medicare", unit: "Tube", gstRate: 12, reorderLevel: 12 },
    { name: "Soframycin Skin Cream", category: "Topical", strength: "30 g", manufacturer: "Encube", unit: "Tube", gstRate: 12, reorderLevel: 10 },
    { name: "Refresh Tears", category: "Ophthalmic", strength: "10 ml", manufacturer: "Allergan", unit: "Dropper", gstRate: 12, reorderLevel: 8 },
    { name: "Moxicip Eye Drops", category: "Ophthalmic", strength: "5 ml", manufacturer: "Cipla", unit: "Dropper", gstRate: 12, reorderLevel: 8 },
    { name: "Insulin Lantus SoloStar", category: "Diabetes", strength: "100 IU/ml", manufacturer: "Sanofi", unit: "Pen", gstRate: 5, reorderLevel: 5 },
    { name: "Human Mixtard 30/70", category: "Diabetes", strength: "40 IU/ml", manufacturer: "Novo Nordisk", unit: "Vial", gstRate: 0, reorderLevel: 5 },
    { name: "Thyronorm 50", category: "Endocrine", strength: "50 mcg", manufacturer: "Abbott", unit: "Bottle of 120", gstRate: 12, reorderLevel: 8 },
    { name: "Atorva 20", category: "Cardiac", strength: "20 mg", manufacturer: "Zydus", unit: "Strip of 15", gstRate: 12, reorderLevel: 12 },
    { name: "Combiflam", category: "Analgesic", strength: "400+325 mg", manufacturer: "Sanofi", unit: "Strip of 20", gstRate: 12, reorderLevel: 20 },
    { name: "Saridon", category: "Analgesic", strength: "Tablet", manufacturer: "Bayer", unit: "Strip of 10", gstRate: 12, reorderLevel: 20 },
    { name: "Zerodol-SP", category: "Analgesic", strength: "100+325+15 mg", manufacturer: "Ipca", unit: "Strip of 10", gstRate: 12, reorderLevel: 15 },
    { name: "Ciplox 500", category: "Antibiotic", strength: "500 mg", manufacturer: "Cipla", unit: "Strip of 10", gstRate: 12, reorderLevel: 12 },
    { name: "Omez 20", category: "Gastro", strength: "20 mg", manufacturer: "Dr. Reddy's", unit: "Strip of 20", gstRate: 12, reorderLevel: 15 },
  ];

  const insertedMeds = await db.insert(medicines).values(medCatalog).returning();
  const today = todayIST();

  // 5. Initial purchases (with FEFO multi-batch, near-expiry, expired, and low-stock scenarios)
  const purchase1Items = insertedMeds.slice(0, 18).map((med, idx) => ({
    medicineId: med.id,
    batchNo: `SM-${240 + idx}A`,
    // First 2 items near-expiry (10 and 20 days), rest healthy 180-540 days
    expiryDate: idx < 2 ? addDaysIST(today, 10 + idx * 10) : addDaysIST(today, 180 + idx * 20),
    qty: idx === 12 ? 4 : 35 + (idx % 5) * 10, // idx 12 (Asthalin) intentionally low stock (4 <= 8)
    costPaise: 4200 + idx * 450,
    salePricePaise: 5800 + idx * 600,
  }));

  await confirmPurchase(db, {
    supplierId: supplierRows[0].id,
    receiptRef: "MPD-2026-8812",
    requestRef: "seed-purchase-001",
    purchaseDate: addDaysIST(today, -12),
    items: purchase1Items,
    actorId: adminUser.id,
  });

  // Second batch for first 5 medicines (later expiry -> tests FEFO ordering!) + remaining medicines
  const purchase2Items = [
    ...insertedMeds.slice(0, 5).map((med, idx) => ({
      medicineId: med.id,
      batchNo: `SM-${350 + idx}B`,
      expiryDate: addDaysIST(today, 420 + idx * 15),
      qty: 40,
      costPaise: 4300 + idx * 450,
      salePricePaise: 6000 + idx * 600,
    })),
    ...insertedMeds.slice(18).map((med, idx) => ({
      medicineId: med.id,
      batchNo: `SL-${500 + idx}A`,
      // Make idx 0 of slice (Shelcal) near-expiry (18 days), idx 1 (Neurobion) low stock (5 <= 15)
      expiryDate: idx === 0 ? addDaysIST(today, 18) : addDaysIST(today, 240 + idx * 15),
      qty: idx === 1 ? 5 : 28 + (idx % 4) * 8,
      costPaise: 5100 + idx * 350,
      salePricePaise: 6900 + idx * 500,
    })),
  ];

  await confirmPurchase(db, {
    supplierId: supplierRows[1].id,
    receiptRef: "RMA-2026-4419",
    requestRef: "seed-purchase-002",
    purchaseDate: addDaysIST(today, -5),
    items: purchase2Items,
    actorId: adminUser.id,
  });

  // Insert one explicitly expired batch on Combiflam so Expired Alerts tab is populated immediately
  const combiflam = insertedMeds.find((m) => m.name === "Combiflam")!;
  await confirmPurchase(db, {
    supplierId: supplierRows[2].id,
    receiptRef: "SHW-2025-1102",
    requestRef: "seed-purchase-003",
    purchaseDate: addDaysIST(today, -120),
    items: [
      {
        medicineId: combiflam.id,
        batchNo: "EXP-2409",
        expiryDate: addDaysIST(today, -14),
        qty: 6,
        costPaise: 3200,
        salePricePaise: 4500,
      },
    ],
    actorId: adminUser.id,
  });

  // 6. Sample confirmed sales (so Dashboard, Invoices, and Reports have real data)
  const doloBatches = await db
    .select()
    .from(batches)
    .where(eq(batches.medicineId, insertedMeds[0].id))
    .orderBy(batches.expiryDate);

  const panDBatches = await db
    .select()
    .from(batches)
    .where(eq(batches.medicineId, insertedMeds[4].id))
    .orderBy(batches.expiryDate);

  if (doloBatches[0] && panDBatches[0]) {
    await confirmSale(db, {
      requestRef: "seed-sale-001",
      customerName: "Arjun Mehta",
      discountPercent: 5,
      items: [
        { medicineId: insertedMeds[0].id, batchId: doloBatches[0].id, qty: 3 },
        { medicineId: insertedMeds[4].id, batchId: panDBatches[0].id, qty: 2 },
      ],
      actorId: staffUser.id,
    });
  }

  const augBatches = await db
    .select()
    .from(batches)
    .where(eq(batches.medicineId, insertedMeds[2].id))
    .orderBy(batches.expiryDate);

  if (augBatches[0]) {
    await confirmSale(db, {
      requestRef: "seed-sale-002",
      customerName: "Priya Choudhary",
      discountPercent: 0,
      items: [{ medicineId: insertedMeds[2].id, batchId: augBatches[0].id, qty: 2 }],
      actorId: adminUser.id,
    });
  }

  // Verify ledger reconciliation invariant
  const mismatch = await db.execute<{ batch_id: string }>(sql`
    SELECT b.id AS batch_id
    FROM batches b
    LEFT JOIN stock_movements sm ON sm.batch_id = b.id
    GROUP BY b.id, b.on_hand_qty
    HAVING b.on_hand_qty <> COALESCE(SUM(sm.delta_qty), 0)
  `);

  if (mismatch.rows.length > 0) {
    throw new Error(`Seed ledger reconciliation failed for ${mismatch.rows.length} batches`);
  }

  console.log("Seed completed successfully!");
  console.log("Demo Admin: admin@medgrid.in / Admin@123");
  console.log("Demo Staff: staff@medgrid.in / Staff@123");
  console.log("Demo Customer: customer@medgrid.in / Customer@123");
  await getPool().end();
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
