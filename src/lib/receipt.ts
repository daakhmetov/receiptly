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
  const items: Item[] = scan.items.map((i) => ({
    id: uid(),
    name: i.name,
    nameEn: i.nameEn,
    qty: i.qty,
    price: round2(i.price),
    category: i.category,
  }));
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

/**
 * Fixes lines where the model's line total disagrees with its own qty × unit price − discount
 * (the classic misread: "=1 190,00" read as 190). A line is only changed when the fix brings
 * the receipt closer to the printed total, so genuine rounding or odd discounts stay as read.
 */
export function repairScan(scan: ScanResult): { scan: ScanResult; fixed: number } {
  const items = scan.items.map((i) => ({ ...i }));
  let fixed = 0;
  const candidates = items
    .map((i, idx) => {
      if (i.unitPrice == null || i.unitPrice <= 0) return null;
      // Shops in Kazakhstan round each line to whole tenge (1,102 kg × 990 = 1 091).
      const gross = scan.currency === "KZT" ? Math.round(i.qty * i.unitPrice) : round2(i.qty * i.unitPrice);
      const expected = round2(gross - (i.discount ?? 0));
      return Math.abs(expected - i.price) >= 1 ? { idx, expected } : null;
    })
    .filter((c): c is { idx: number; expected: number } => c != null);

  for (const c of candidates) {
    if (scan.total == null) continue;
    const before = Math.abs(scan.total - itemsTotal(items));
    const old = items[c.idx].price;
    items[c.idx].price = c.expected;
    if (Math.abs(scan.total - itemsTotal(items)) < before) fixed++;
    else items[c.idx].price = old;
  }
  return { scan: { ...scan, items }, fixed };
}

/** How far the items are from the printed total (0 when unknown). */
export function scanGap(scan: ScanResult) {
  return scan.total == null ? 0 : Math.abs(round2(scan.total - itemsTotal(scan.items)));
}
