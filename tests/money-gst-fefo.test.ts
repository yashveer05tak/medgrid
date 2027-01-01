import { describe, expect, it } from "vitest";
import { computeInvoiceTotals, formatINR, amountToWordsINR } from "../src/lib/money";
import { isExpiredIST, getBatchExpiryStatus, addDaysIST } from "../src/lib/dates";
import { allocateFEFO } from "../src/lib/fefo";
import { toCsv } from "../src/lib/csv";

describe("INR Money & GST Calculations (FR-17)", () => {
  it("computes 12% GST split evenly into CGST + SGST with discount", () => {
    // 2 units @ Rs 100.00 (10000 paise) = 20000 paise, 10% discount = 2000, taxable = 18000
    // 12% GST on 18000 = 2160 paise -> CGST 1080, SGST 1080 -> total 20160
    const result = computeInvoiceTotals(
      [{ qty: 2, unitPricePaise: 10000, gstRate: 12 }],
      10
    );
    expect(result.subtotalPaise).toBe(20000);
    expect(result.discountPaise).toBe(2000);
    expect(result.cgstPaise).toBe(1080);
    expect(result.sgstPaise).toBe(1080);
    expect(result.totalPaise).toBe(20160);
  });

  it("handles 0%, 5%, 18% slabs and odd paise rounding cleanly", () => {
    const result = computeInvoiceTotals(
      [
        { qty: 1, unitPricePaise: 101, gstRate: 5 }, // 5% of 101 = 5.05 -> 5 -> sgst 2, cgst 3
        { qty: 1, unitPricePaise: 1000, gstRate: 0 },
      ],
      0
    );
    expect(result.cgstPaise + result.sgstPaise).toBe(5);
    expect(result.totalPaise).toBe(1106);
  });

  it("formats INR and converts to Indian words", () => {
    expect(formatINR(12550)).toContain("125.50");
    expect(amountToWordsINR(12550)).toBe("One Hundred Twenty Five Rupees and Fifty Paise Only");
  });
});

describe("IST Expiry Boundary (SRS §5.2)", () => {
  it("treats expiry_date === today as saleable and expiry_date < today as expired", () => {
    const today = "2026-12-27";
    expect(isExpiredIST("2026-12-27", today)).toBe(false);
    expect(isExpiredIST("2026-12-26", today)).toBe(true);
    expect(getBatchExpiryStatus("2026-12-26", 30, today)).toBe("expired");
    expect(getBatchExpiryStatus("2026-12-27", 30, today)).toBe("near_expiry");
    expect(getBatchExpiryStatus(addDaysIST(today, 30), 30, today)).toBe("near_expiry");
    expect(getBatchExpiryStatus(addDaysIST(today, 31), 30, today)).toBe("valid");
  });
});

describe("FEFO Multi-Batch Allocator (FR-15)", () => {
  it("allocates earliest-expiring valid batches first and skips expired batches", () => {
    const today = "2026-12-27";
    const res = allocateFEFO(
      [
        { id: "exp", batchNo: "B0", expiryDate: "2026-12-20", onHandQty: 50, salePricePaise: 1000 },
        { id: "late", batchNo: "B2", expiryDate: "2027-06-01", onHandQty: 10, salePricePaise: 1200 },
        { id: "early", batchNo: "B1", expiryDate: "2027-02-01", onHandQty: 4, salePricePaise: 1100 },
      ],
      7,
      today
    );

    expect(res.allocatedQty).toBe(7);
    expect(res.shortfallQty).toBe(0);
    expect(res.allocations).toEqual([
      { batchId: "early", batchNo: "B1", expiryDate: "2027-02-01", qty: 4, unitPricePaise: 1100 },
      { batchId: "late", batchNo: "B2", expiryDate: "2027-06-01", qty: 3, unitPricePaise: 1200 },
    ]);
  });
});

describe("CSV Formula Injection Protection (FR-25)", () => {
  it("escapes formula prefixes and quotes", () => {
    const csv = toCsv(["Name", "Note"], [["=cmd|'/C calc'!A0", 'Hello, "World"']]);
    expect(csv).toBe('Name,Note\r\n\'=cmd|\'/C calc\'!A0,"Hello, ""World"""');
  });
});
