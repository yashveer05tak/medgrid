/**
 * Exact integer-paise monetary arithmetic & Indian GST (CGST/SGST) helpers.
 * Prices are stored exclusive of GST in integer paise (1 INR = 100 paise).
 */

const INR_FORMATTER = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatINR(paise: number): string {
  return INR_FORMATTER.format(paise / 100);
}

export function rupeesToPaise(rupees: number): number {
  return Math.round(rupees * 100);
}

export interface SaleLineInput {
  qty: number;
  unitPricePaise: number;
  gstRate: number; // 0 | 5 | 12 | 18
}

export interface ComputedSaleLine {
  grossPaise: number;
  discountPaise: number;
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  lineTotalPaise: number;
}

export interface ComputedInvoiceTotals {
  lines: ComputedSaleLine[];
  subtotalPaise: number;
  discountPaise: number;
  cgstPaise: number;
  sgstPaise: number;
  totalPaise: number;
}

export function computeInvoiceTotals(
  items: SaleLineInput[],
  discountPercent: number = 0
): ComputedInvoiceTotals {
  const clampedDisc = Math.max(0, Math.min(100, discountPercent));
  let subtotalPaise = 0;
  let totalDiscountPaise = 0;
  let totalCgstPaise = 0;
  let totalSgstPaise = 0;
  let grandTotalPaise = 0;

  const lines: ComputedSaleLine[] = items.map((item) => {
    const grossPaise = item.qty * item.unitPricePaise;
    const discountPaise = Math.round((grossPaise * clampedDisc) / 100);
    const taxablePaise = grossPaise - discountPaise;
    // Split GST evenly into CGST + SGST; assign any odd 1-paise remainder to CGST if needed,
    // or compute total tax and split. Using floor + remainder keeps cgst + sgst === totalTax.
    const totalTaxPaise = Math.round((taxablePaise * item.gstRate) / 100);
    const sgstPaise = Math.floor(totalTaxPaise / 2);
    const cgstPaise = totalTaxPaise - sgstPaise;
    const lineTotalPaise = taxablePaise + cgstPaise + sgstPaise;

    subtotalPaise += grossPaise;
    totalDiscountPaise += discountPaise;
    totalCgstPaise += cgstPaise;
    totalSgstPaise += sgstPaise;
    grandTotalPaise += lineTotalPaise;

    return {
      grossPaise,
      discountPaise,
      taxablePaise,
      cgstPaise,
      sgstPaise,
      lineTotalPaise,
    };
  });

  return {
    lines,
    subtotalPaise,
    discountPaise: totalDiscountPaise,
    cgstPaise: totalCgstPaise,
    sgstPaise: totalSgstPaise,
    totalPaise: grandTotalPaise,
  };
}

const ONES = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function twoDigits(n: number): string {
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return `${TENS[t]}${o ? " " + ONES[o] : ""}`.trim();
}

function integerToIndianWords(num: number): string {
  if (num === 0) return "Zero";
  const parts: string[] = [];
  const crore = Math.floor(num / 10000000);
  num %= 10000000;
  const lakh = Math.floor(num / 100000);
  num %= 100000;
  const thousand = Math.floor(num / 1000);
  num %= 1000;
  const hundred = Math.floor(num / 100);
  const rem = num % 100;

  if (crore) parts.push(`${integerToIndianWords(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (hundred) parts.push(`${ONES[hundred]} Hundred`);
  if (rem) parts.push(twoDigits(rem));
  return parts.join(" ");
}

export function amountToWordsINR(paise: number): string {
  const safe = Number.isFinite(paise) ? Math.max(0, Math.round(paise)) : 0;
  const rupees = Math.floor(safe / 100);
  const remPaise = safe % 100;
  const rupeeWords = `${integerToIndianWords(rupees)} Rupees`;
  if (remPaise === 0) return `${rupeeWords} Only`;
  return `${rupeeWords} and ${twoDigits(remPaise)} Paise Only`;
}
