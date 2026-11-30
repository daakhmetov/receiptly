import { test } from "node:test";
import assert from "node:assert/strict";
import { byCategory, cumulativeByDay, insights, monthlyTotals, topStores } from "./stats.ts";
import type { Receipt } from "./types.ts";

const r = (date: string, store: string, items: [number, Receipt["items"][number]["category"]][]): Receipt => ({
  id: date + store,
  store,
  date,
  currency: "KZT",
  printedTotal: null,
  source: "demo",
  createdAt: 0,
  items: items.map(([price, category], i) => ({ id: String(i), name: "x", nameEn: "x", qty: 1, price, category })),
});

const data = [
  r("2026-10-02", "Magnum", [[1000, "dairy"], [500, "snacks"]]),
  r("2026-10-20", "Small", [[3000, "meat"]]),
  r("2026-11-01", "Magnum", [[2000, "dairy"], [1500, "snacks"], [-100, "other"]]),
  r("2026-11-03", "magnum ", [[600, "drinks"]]),
];

test("byCategory sums and sorts, ignoring net-negative categories", () => {
  const c = byCategory(data.slice(2));
  assert.deepEqual(c.map((x) => [x.id, x.total]), [["dairy", 2000], ["snacks", 1500], ["drinks", 600]]);
  assert.equal(Math.round(c[0].share * 100), 49);
});

test("cumulativeByDay runs a total and stops at today", () => {
  const c = cumulativeByDay(data, "2026-11", 4);
  assert.deepEqual(c.slice(0, 5), [3400, 3400, 4000, 4000, null]);
  assert.equal(c.length, 30);
});

test("monthlyTotals returns oldest first", () => {
  assert.deepEqual(monthlyTotals(data, "2026-11", 3), [
    { month: "2026-09", total: 0 },
    { month: "2026-10", total: 4500 },
    { month: "2026-11", total: 4000 },
  ]);
});

test("topStores merges names case-insensitively", () => {
  assert.deepEqual(topStores(data.slice(2))[0], { store: "Magnum", total: 4000, visits: 2 });
});

test("insights compares with the same days of last month", () => {
  const i = insights(data, "2026-11", 5);
  assert.equal(i.curTotal, 4000);
  assert.equal(i.lastTotal, 1500);
  assert.equal(i.biggest?.id, "dairy");
});
