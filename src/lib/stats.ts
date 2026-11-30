import { CATEGORIES, type CategoryId } from "./categories.ts";
import type { Item, Receipt } from "./types.ts";
import { daysInMonth, monthKey, shiftMonth } from "./dates.ts";
import { receiptTotal } from "./receipt.ts";
import { round2 } from "./money.ts";

export function receiptsIn(receipts: Receipt[], month: string) {
  return receipts.filter((r) => monthKey(r.date) === month);
}

export function totalOf(receipts: Receipt[]) {
  return round2(receipts.reduce((s, r) => s + receiptTotal(r), 0));
}

/** Months that have receipts, newest first, always including the current one. */
export function monthsWithData(receipts: Receipt[], current: string) {
  const set = new Set(receipts.map((r) => monthKey(r.date)));
  set.add(current);
  return [...set].sort().reverse();
}

export type CategoryTotal = { id: CategoryId; total: number; share: number; items: (Item & { receipt: Receipt })[] };

/** Spending per category for a set of receipts, biggest first. Negative lines (discounts) reduce "other". */
export function byCategory(receipts: Receipt[]): CategoryTotal[] {
  const map = new Map<CategoryId, CategoryTotal>();
  for (const r of receipts) {
    for (const i of r.items) {
      const t = map.get(i.category) ?? { id: i.category, total: 0, share: 0, items: [] };
      t.total += i.price;
      t.items.push({ ...i, receipt: r });
      map.set(i.category, t);
    }
  }
  const list = [...map.values()].filter((t) => t.total > 0.005);
  const sum = list.reduce((s, t) => s + t.total, 0);
  for (const t of list) {
    t.total = round2(t.total);
    t.share = sum ? t.total / sum : 0;
    t.items.sort((a, b) => b.price - a.price);
  }
  const order = new Map(CATEGORIES.map((c, i) => [c.id, i]));
  return list.sort((a, b) => b.total - a.total || order.get(a.id)! - order.get(b.id)!);
}

/** Running total per day of month: index 0 = day 1. Days after `uptoDay` are null. */
export function cumulativeByDay(receipts: Receipt[], month: string, uptoDay?: number): (number | null)[] {
  const n = daysInMonth(month);
  const daily = new Array<number>(n).fill(0);
  for (const r of receiptsIn(receipts, month)) {
    const d = Number(r.date.slice(8, 10));
    if (d >= 1 && d <= n) daily[d - 1] += receiptTotal(r);
  }
  let run = 0;
  return daily.map((v, i) => {
    run += v;
    return uptoDay != null && i + 1 > uptoDay ? null : round2(run);
  });
}

/** Totals for the `count` months ending at `month`, oldest first. */
export function monthlyTotals(receipts: Receipt[], month: string, count = 6) {
  return Array.from({ length: count }, (_, i) => {
    const key = shiftMonth(month, i - count + 1);
    return { month: key, total: totalOf(receiptsIn(receipts, key)) };
  });
}

export function topStores(receipts: Receipt[], limit = 4) {
  const map = new Map<string, { store: string; total: number; visits: number }>();
  for (const r of receipts) {
    const key = r.store.trim().toLowerCase();
    const s = map.get(key) ?? { store: r.store.trim(), total: 0, visits: 0 };
    s.total += receiptTotal(r);
    s.visits += 1;
    map.set(key, s);
  }
  return [...map.values()]
    .map((s) => ({ ...s, total: round2(s.total) }))
    .sort((a, b) => b.total - a.total)
    .slice(0, limit);
}

/**
 * Compares this month so far with the same days of last month, and finds the category
 * that grew the most. Returns plain facts; the UI turns them into a sentence.
 */
export function insights(receipts: Receipt[], month: string, day: number) {
  const prev = shiftMonth(month, -1);
  const upto = Math.min(day, daysInMonth(prev));
  const cur = receiptsIn(receipts, month).filter((r) => Number(r.date.slice(8, 10)) <= day);
  const last = receiptsIn(receipts, prev).filter((r) => Number(r.date.slice(8, 10)) <= upto);
  const curTotal = totalOf(cur);
  const lastTotal = totalOf(last);
  const change = lastTotal > 0 ? (curTotal - lastTotal) / lastTotal : null;

  const lastBy = new Map(byCategory(last).map((c) => [c.id, c.total]));
  let biggest: { id: CategoryId; delta: number; now: number; before: number } | null = null;
  for (const c of byCategory(cur)) {
    const before = lastBy.get(c.id) ?? 0;
    const delta = c.total - before;
    if (delta > 0 && (!biggest || delta > biggest.delta)) biggest = { id: c.id, delta: round2(delta), now: c.total, before };
  }
  return { curTotal, lastTotal, change, biggest, hasLast: last.length > 0 };
}

/** Linear projection of the month-end total from spending so far. */
export function projectMonthEnd(spent: number, day: number, month: string) {
  if (day <= 0) return spent;
  return round2((spent / day) * daysInMonth(month));
}
