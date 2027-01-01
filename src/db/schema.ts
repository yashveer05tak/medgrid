import {
  pgTable,
  uuid,
  text,
  boolean,
  integer,
  smallint,
  date,
  timestamp,
  numeric,
  uniqueIndex,
  index,
  check,
  pgSequence,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const salesInvoiceSeq = pgSequence("sales_invoice_seq", {
  startWith: 1001,
  increment: 1,
});

export const storeSettings = pgTable("store_settings", {
  id: integer("id").primaryKey().default(1),
  storeName: text("store_name").notNull().default("Medgrid"),
  address: text("address").notNull().default("Station Road, Jodhpur, Rajasthan 342001"),
  phone: text("phone").notNull().default("+91 291 264 1122"),
  gstin: text("gstin").notNull().default("08AABCS1429B1Z5"),
  dlNumber: text("dl_number").notNull().default("RJ-JOD-2026-00412"),
  expiryWarningDays: integer("expiry_warning_days").notNull().default(30),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: text("role", { enum: ["admin", "staff", "customer"] }).notNull().default("customer"),
    phone: text("phone").notNull().default(""),
    addressLine: text("address_line").notNull().default(""),
    city: text("city").notNull().default(""),
    state: text("state").notNull().default(""),
    pincode: text("pincode").notNull().default(""),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("users_email_idx").on(t.email)]
);

export const medicines = pgTable(
  "medicines",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    category: text("category").notNull(),
    strength: text("strength").notNull(),
    manufacturer: text("manufacturer").notNull(),
    unit: text("unit").notNull(),
    gstRate: smallint("gst_rate").notNull().default(12),
    reorderLevel: integer("reorder_level").notNull().default(10),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("medicines_name_idx").on(sql`lower(${t.name})`),
    index("medicines_category_idx").on(t.category),
    index("medicines_active_idx").on(t.active),
    check("medicines_gst_rate_chk", sql`${t.gstRate} IN (0, 5, 12, 18)`),
    check("medicines_reorder_chk", sql`${t.reorderLevel} >= 0`),
  ]
);

export const batches = pgTable(
  "batches",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    medicineId: uuid("medicine_id")
      .notNull()
      .references(() => medicines.id, { onDelete: "restrict" }),
    batchNo: text("batch_no").notNull(),
    expiryDate: date("expiry_date", { mode: "string" }).notNull(),
    onHandQty: integer("on_hand_qty").notNull().default(0),
    costPaise: integer("cost_paise").notNull(),
    salePricePaise: integer("sale_price_paise").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("batches_med_batch_uniq").on(t.medicineId, t.batchNo),
    index("batches_med_expiry_idx").on(t.medicineId, t.expiryDate),
    check("batches_on_hand_nonneg", sql`${t.onHandQty} >= 0`),
    check("batches_cost_nonneg", sql`${t.costPaise} >= 0`),
    check("batches_price_nonneg", sql`${t.salePricePaise} >= 0`),
  ]
);

export const suppliers = pgTable(
  "suppliers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    contactPerson: text("contact_person").notNull().default(""),
    phone: text("phone").notNull(),
    email: text("email").notNull().default(""),
    address: text("address").notNull().default(""),
    gstin: text("gstin").notNull().default(""),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("suppliers_name_idx").on(sql`lower(${t.name})`)]
);

export const purchases = pgTable(
  "purchases",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    supplierId: uuid("supplier_id")
      .notNull()
      .references(() => suppliers.id, { onDelete: "restrict" }),
    receiptRef: text("receipt_ref").notNull(),
    requestRef: text("request_ref").notNull(),
    purchaseDate: date("purchase_date", { mode: "string" }).notNull(),
    subtotalPaise: integer("subtotal_paise").notNull(),
    taxPaise: integer("tax_paise").notNull(),
    totalPaise: integer("total_paise").notNull(),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("purchases_request_ref_uniq").on(t.requestRef),
    index("purchases_date_idx").on(t.purchaseDate),
  ]
);

export const purchaseItems = pgTable("purchase_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  purchaseId: uuid("purchase_id")
    .notNull()
    .references(() => purchases.id, { onDelete: "cascade" }),
  medicineId: uuid("medicine_id")
    .notNull()
    .references(() => medicines.id, { onDelete: "restrict" }),
  batchId: uuid("batch_id")
    .notNull()
    .references(() => batches.id, { onDelete: "restrict" }),
  qty: integer("qty").notNull(),
  unitCostPaise: integer("unit_cost_paise").notNull(),
  gstRate: smallint("gst_rate").notNull(),
  lineTaxPaise: integer("line_tax_paise").notNull(),
  lineTotalPaise: integer("line_total_paise").notNull(),
});

export const salesInvoices = pgTable(
  "sales_invoices",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    invoiceNo: text("invoice_no").notNull(),
    requestRef: text("request_ref").notNull(),
    customerName: text("customer_name").notNull().default("Walk-in Customer"),
    invoiceDate: timestamp("invoice_date", { withTimezone: true }).notNull().defaultNow(),
    subtotalPaise: integer("subtotal_paise").notNull(),
    discountPercent: numeric("discount_percent", { precision: 5, scale: 2 }).notNull().default("0"),
    discountPaise: integer("discount_paise").notNull().default(0),
    cgstPaise: integer("cgst_paise").notNull(),
    sgstPaise: integer("sgst_paise").notNull(),
    totalPaise: integer("total_paise").notNull(),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("sales_invoice_no_uniq").on(t.invoiceNo),
    uniqueIndex("sales_request_ref_uniq").on(t.requestRef),
    index("sales_date_idx").on(t.invoiceDate),
  ]
);

export const saleItems = pgTable("sale_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  saleId: uuid("sale_id")
    .notNull()
    .references(() => salesInvoices.id, { onDelete: "cascade" }),
  medicineId: uuid("medicine_id")
    .notNull()
    .references(() => medicines.id, { onDelete: "restrict" }),
  batchId: uuid("batch_id")
    .notNull()
    .references(() => batches.id, { onDelete: "restrict" }),
  qty: integer("qty").notNull(),
  unitPricePaise: integer("unit_price_paise").notNull(),
  gstRate: smallint("gst_rate").notNull(),
  taxablePaise: integer("taxable_paise").notNull(),
  cgstPaise: integer("cgst_paise").notNull(),
  sgstPaise: integer("sgst_paise").notNull(),
  lineTotalPaise: integer("line_total_paise").notNull(),
});

export const stockMovements = pgTable(
  "stock_movements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    batchId: uuid("batch_id")
      .notNull()
      .references(() => batches.id, { onDelete: "restrict" }),
    deltaQty: integer("delta_qty").notNull(),
    sourceType: text("source_type", { enum: ["purchase", "sale", "adjustment"] }).notNull(),
    sourceId: uuid("source_id"),
    reason: text("reason").notNull().default(""),
    actorId: uuid("actor_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("movements_batch_idx").on(t.batchId),
    index("movements_created_idx").on(t.createdAt),
  ]
);
