const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
const wholeMoney = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

/** ₹1,200 for whole rupees, ₹1,200.50 when there are paise. */
export const inr = (n) => {
  const value = Number(n) || 0;
  return Number.isInteger(value) ? wholeMoney.format(value) : money.format(value);
};

export function thisMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function monthLabel(m) {
  const [y, mo] = m.split("-");
  return new Date(Number(y), Number(mo) - 1, 1).toLocaleString("en-IN", { month: "long", year: "numeric" });
}

export function fmtDate(s) {
  return new Date(`${s}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

/** "2026-12" moved by a number of months (negative = earlier). */
export function shiftMonth(m, delta) {
  const [y, mo] = m.split("-").map(Number);
  const index = y * 12 + (mo - 1) + delta;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

/** "2026-11" -> "Nov" */
export function monthShort(m) {
  const [y, mo] = m.split("-");
  return new Date(Number(y), Number(mo) - 1, 1).toLocaleString("en-IN", { month: "short" });
}

/** Percentage change from `before` to `now`, or null when there is nothing to compare with. */
export function pctChange(now, before) {
  if (!before) return null;
  return Math.round(((now - before) / before) * 100);
}
