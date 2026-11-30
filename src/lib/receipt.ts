import type { CategoryId } from "./categories.ts";
import type { Item, Receipt } from "./types.ts";
import type { ScanResult } from "./scan.ts";
import { round2 } from "./money.ts";
import { uid } from "./id.ts";

export function itemsTotal(items: Pick<Item, "price">[]) {
  return round2(items.reduce((s, i) => s + (Number.isFinite(i.price) ? i.price : 0), 0));
}

/** What the receipt cost: the sum of its lines (the printed total is only used as a check). */
export function receiptTotal(r: Pick<Receipt, "items">) {
  return itemsTotal(r.items);
}

/**
 * Compares the item lines with the printed total. A mismatch usually means the model
 * misread or skipped a line, so the UI asks the user to check it.
 */
export function reconcile(r: Pick<Receipt, "items" | "printedTotal">): { ok: boolean; diff: number } {
  if (r.printedTotal == null) return { ok: true, diff: 0 };
  const diff = round2(r.printedTotal - itemsTotal(r.items));
  // Allow rounding to the nearest tenge (KZ shops round cash totals).
  return { ok: Math.abs(diff) < 1, diff };
}

/**
 * Key used to remember a user's category correction: lowercase, no digits, units or
 * punctuation, so "Молоко 2,5% 1л" and "МОЛОКО 2.5% 0,9Л" map to the same rule.
 */
export function ruleKey(name: string) {
  return name
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/\d+([.,]\d+)?\s*(%|кг|гр|г|мл|л|шт|kg|g|ml|l|pcs)?(?!\p{L})/giu, " ")
    .replace(/[^\p{L}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1)
    .slice(0, 3)
    .join(" ");
}

export function applyRules<T extends { name: string; category: CategoryId; learned?: boolean }>(
  items: T[],
  rules: Record<string, CategoryId>,
): T[] {
  return items.map((i) => {
    const k = ruleKey(i.name);
    const rule = k ? rules[k] : undefined;
    return rule && rule !== i.category ? { ...i, category: rule, learned: true } : i;
  });
}

/** New rules from items whose category the user changed compared to what the AI suggested. */
export function learnRules(
  before: { id: string; category: CategoryId }[],
  after: { id: string; name: string; category: CategoryId }[],
): Record<string, CategoryId> {
  const orig = new Map(before.map((i) => [i.id, i.category]));
  const out: Record<string, CategoryId> = {};
  for (const i of after) {
    const was = orig.get(i.id);
    const k = ruleKey(i.name);
    if (was && was !== i.category && k) out[k] = i.category;
  }
  return out;
}

export function receiptFromScan(
  scan: ScanResult,
  opts: { rules: Record<string, CategoryId>; fallbackDate: string; source: Receipt["source"]; thumb?: string },
): Receipt {
  const items: Item[] = scan.items.map((i) => ({ id: uid(), ...i, price: round2(i.price) }));
  return {
    id: uid(),
    store: scan.store,
    date: scan.date ?? opts.fallbackDate,
    currency: scan.currency,
    items: applyRules(items, opts.rules),
    printedTotal: scan.total,
    thumb: opts.thumb,
    source: opts.source,
    createdAt: Date.now(),
  };
}
