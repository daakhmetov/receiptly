export function pad2(n: number) {
  return String(n).padStart(2, "0");
}

export function toISODate(d: Date) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function today() {
  return toISODate(new Date());
}

/** "2026-11" */
export function monthKey(date: string) {
  return date.slice(0, 7);
}

export function shiftMonth(key: string, delta: number) {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
}

export function daysInMonth(key: string) {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m, 0).getDate();
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function monthName(key: string, short = false) {
  const name = MONTHS[Number(key.slice(5, 7)) - 1] ?? key;
  return short ? name.slice(0, 3) : name;
}

export function formatDate(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  const thisYear = new Date().getFullYear();
  return `${d} ${MONTHS[m - 1].slice(0, 3)}${y !== thisYear ? ` ${y}` : ""}`;
}

/** Accepts YYYY-MM-DD, DD.MM.YYYY, DD.MM.YY, DD/MM/YYYY. Returns YYYY-MM-DD or null. */
export function parseReceiptDate(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim();
  let y: number, m: number, d: number;
  let match = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (match) {
    [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  } else if ((match = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/))) {
    [d, m, y] = [Number(match[1]), Number(match[2]), Number(match[3])];
    if (y < 100) y += 2000;
  } else return null;
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 2000 || y > 2100) return null;
  return `${y}-${pad2(m)}-${pad2(d)}`;
}
