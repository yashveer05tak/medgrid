import { z } from "zod";

function isValidCalendarDate(val: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
  const [y, m, d] = val.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

const isoDateSchema = z
  .string()
  .refine(isValidCalendarDate, "Date must be a valid YYYY-MM-DD calendar date");

const MAX_INT = 2_000_000_000;

export const loginSchema = z.object({
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

export const registerCustomerSchema = z.object({
  name: z.string().trim().min(2, "Full name is required").max(120),
  email: z.string().trim().email("Enter a valid email address").toLowerCase(),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  phone: z
    .string()
    .trim()
    .min(10, "Enter a valid 10-digit mobile number")
    .max(20, "Phone number is too long")
    .regex(/^[+\d\s\-()]{10,20}$/, "Enter a valid phone number")
    .refine((v) => v.replace(/\D/g, "").length >= 10, "Phone number must contain at least 10 digits"),
  addressLine: z.string().trim().min(5, "Street / house address is required").max(260),
  city: z.string().trim().min(2, "City is required").max(80),
  state: z.string().trim().min(2, "State is required").max(80),
  pincode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter a valid 6-digit PIN code"),
});

export const medicineSchema = z.object({
  name: z.string().trim().min(2, "Medicine name is required").max(160),
  category: z.string().trim().min(2, "Category is required").max(80),
  strength: z.string().trim().min(1, "Strength is required").max(60),
  manufacturer: z.string().trim().min(2, "Manufacturer is required").max(120),
  unit: z.string().trim().min(1, "Unit is required").max(40),
  gstRate: z.union([z.literal(0), z.literal(5), z.literal(12), z.literal(18)]),
  reorderLevel: z.number().int().min(0).max(100000),
  active: z.boolean().optional(),
});

export const supplierSchema = z.object({
  name: z.string().trim().min(2, "Supplier name is required").max(160),
  contactPerson: z.string().trim().max(120).optional().default(""),
  phone: z.string().trim().min(6, "Valid phone is required").max(30),
  email: z.string().trim().email().or(z.literal("")).optional().default(""),
  address: z.string().trim().max(300).optional().default(""),
  gstin: z.string().trim().max(20).optional().default(""),
  active: z.boolean().optional(),
});

export const purchaseLineSchema = z.object({
  medicineId: z.string().uuid(),
  batchNo: z.string().trim().min(1, "Batch number is required").max(60),
  expiryDate: isoDateSchema,
  qty: z.number().int().positive("Quantity must be positive").max(1_000_000),
  costPaise: z.number().int().nonnegative().max(MAX_INT),
  salePricePaise: z.number().int().nonnegative().max(MAX_INT),
});

export const createPurchaseSchema = z.object({
  supplierId: z.string().uuid(),
  receiptRef: z.string().trim().min(1, "Receipt reference is required").max(80),
  requestRef: z.string().trim().min(8, "Request reference is required").max(120),
  purchaseDate: isoDateSchema,
  items: z.array(purchaseLineSchema).min(1, "At least one line item is required"),
});

export const saleLineSchema = z.object({
  medicineId: z.string().uuid(),
  batchId: z.string().uuid(),
  qty: z.number().int().positive("Quantity must be positive").max(1_000_000),
});

export const createSaleSchema = z.object({
  requestRef: z.string().trim().min(8, "Request reference is required").max(120),
  customerName: z.string().trim().max(120).optional().default("Walk-in Customer"),
  discountPercent: z.number().min(0).max(50).optional().default(0),
  items: z.array(saleLineSchema).min(1, "At least one item is required"),
});

export const createAdjustmentSchema = z.object({
  batchId: z.string().uuid(),
  deltaQty: z
    .number()
    .int()
    .min(-1_000_000)
    .max(1_000_000)
    .refine((v) => v !== 0, "Adjustment quantity cannot be zero"),
  reason: z.string().trim().min(3, "Adjustment reason is required").max(300),
});

export const createUserSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  role: z.enum(["admin", "staff", "customer"]),
});

export const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  role: z.enum(["admin", "staff", "customer"]).optional(),
  active: z.boolean().optional(),
  password: z.string().min(8).optional(),
});

export const updateSettingsSchema = z.object({
  storeName: z.string().trim().min(2).max(160),
  address: z.string().trim().min(4).max(300),
  phone: z.string().trim().min(6).max(30),
  gstin: z.string().trim().max(20),
  dlNumber: z.string().trim().max(40),
  expiryWarningDays: z.number().int().min(1).max(365),
});

export const assistantChatSchema = z.object({
  messages: z
    .array(
      z.discriminatedUnion("role", [
        z.object({
          role: z.literal("user"),
          text: z.string().trim().min(1).max(2000),
        }),
        z.object({
          role: z.literal("model"),
          text: z.string().trim().min(1).max(12000),
        }),
      ])
    )
    .min(1)
    .max(30),
});
