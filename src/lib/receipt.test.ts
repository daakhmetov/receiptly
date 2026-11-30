import { test } from "node:test";
import assert from "node:assert/strict";
import { applyRules, learnRules, reconcile, ruleKey, receiptFromScan } from "./receipt.ts";
import { parseScan } from "./scan.ts";
import { SAMPLES, sampleScan, sampleTotal } from "./samples.ts";

test("parseScan normalizes a messy model response", () => {
  const scan = parseScan({
    isReceipt: true,
    store: " Magnum ",
    date: "15.11.2026",
    currency: "тг",
    items: [
      { name: "Молоко 2,5% 1л", nameEn: "Milk", qty: "2", price: "1 298,00", category: "dairy" },
      { name: "Хлеб", price: 260, category: "bread" },
      { name: "", price: 100, category: "other" },
      { name: "Unreadable", price: null, category: "other" },
    ],
    total: "1 558,00",
  });
  assert.ok(scan);
  assert.equal(scan.store, "Magnum");
  assert.equal(scan.date, "2026-11-15");
  assert.equal(scan.currency, "KZT");
  assert.equal(scan.total, 1558);
  assert.deepEqual(
    scan.items.map((i) => [i.name, i.nameEn, i.qty, i.price, i.category]),
    [
      ["Молоко 2,5% 1л", "Milk", 2, 1298, "dairy"],
      ["Хлеб", "Хлеб", 1, 260, "other"],
    ],
  );
});

test("parseScan rejects non-objects", () => {
  assert.equal(parseScan("nope"), null);
  assert.equal(parseScan({ items: "x" }), null);
});

test("reconcile flags totals that don't add up", () => {
  const items = [{ price: 1000 }, { price: 500.4 }] as never;
  assert.deepEqual(reconcile({ items, printedTotal: 1500 }), { ok: true, diff: -0.4 });
  assert.deepEqual(reconcile({ items, printedTotal: 1800 }), { ok: false, diff: 299.6 });
  assert.deepEqual(reconcile({ items, printedTotal: null }), { ok: true, diff: 0 });
});

test("ruleKey ignores sizes, units and case", () => {
  assert.equal(ruleKey("Молоко Food Master 2,5% 1л"), ruleKey("МОЛОКО FOOD MASTER 3,2% 0,9Л"));
  assert.equal(ruleKey("Пакет майка"), "пакет майка");
  assert.equal(ruleKey("123"), "");
});

test("learned corrections are applied to later scans", () => {
  const before = [{ id: "a", name: "Айран Моё 1л", category: "drinks" as const }];
  const after = [{ id: "a", name: "Айран Моё 1л", category: "dairy" as const }];
  const rules = learnRules(before, after);
  assert.deepEqual(rules, { "айран мое": "dairy" });
  const next = applyRules([{ name: "АЙРАН МОЁ 0,5л", category: "drinks" as "drinks" | "dairy", learned: false }], rules);
  assert.equal(next[0].category, "dairy");
  assert.equal(next[0].learned, true);
});

test("sample receipts are internally consistent", () => {
  for (const s of SAMPLES) {
    const r = receiptFromScan(sampleScan(s), { rules: {}, fallbackDate: "2026-01-01", source: "sample" });
    assert.ok(reconcile(r).ok, s.id);
    assert.equal(r.printedTotal, sampleTotal(s));
  }
});
