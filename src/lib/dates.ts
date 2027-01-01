/**
 * Store timezone date helpers.
 * SRS §5.2 expiry-boundary convention:
 *   Store timezone is IST (Asia/Kolkata, UTC+05:30).
 *   A batch is EXPIRED when expiry_date < todayIST() (remains saleable through its listed expiry day).
 */

const IST_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function todayIST(now: Date = new Date()): string {
  return IST_FORMATTER.format(now); // YYYY-MM-DD
}

export function addDaysIST(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function isExpiredIST(expiryDate: string, today: string = todayIST()): boolean {
  return expiryDate < today;
}

export type BatchExpiryStatus = "expired" | "near_expiry" | "valid";

export function getBatchExpiryStatus(
  expiryDate: string,
  warningDays: number,
  today: string = todayIST()
): BatchExpiryStatus {
  if (expiryDate < today) return "expired";
  const warnLimit = addDaysIST(today, warningDays);
  if (expiryDate <= warnLimit) return "near_expiry";
  return "valid";
}

export function formatDateIN(dateInput: string | Date): string {
  const d = typeof dateInput === "string" ? new Date(dateInput + (dateInput.length === 10 ? "T00:00:00Z" : "")) : dateInput;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}
