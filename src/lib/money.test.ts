import { test } from "node:test";
import assert from "node:assert/strict";
import { formatMoney, parseAmount, formatCompact } from "./money.ts";
import { parseReceiptDate } from "./dates.ts";

test("parseAmount reads receipt number formats", () => {
  assert.equal(parseAmount("1 290,00"), 1290);
  assert.equal(parseAmount("1 290,50 ₸"), 1290.5);
  assert.equal(parseAmount("1.290,50"), 1290.5);
  assert.equal(parseAmount("1,290.50"), 1290.5);
  assert.equal(parseAmount("1,290"), 1290);
  assert.equal(parseAmount("12,5"), 12.5);
  assert.equal(parseAmount("0.532"), 0.532);
  assert.equal(parseAmount("-200,00"), -200);
  assert.equal(parseAmount("2 499 тг"), 2499);
  assert.equal(parseAmount(349), 349);
  assert.equal(parseAmount("—"), null);
  assert.equal(parseAmount(null), null);
});

test("formatMoney puts the tenge sign after the number", () => {
  assert.equal(formatMoney(12345), "12 345 ₸");
  assert.equal(formatMoney(99.5), "99,50 ₸");
  assert.equal(formatMoney(-200), "−200 ₸");
  assert.equal(formatMoney(5, "USD"), "$5");
  assert.equal(formatCompact(252006), "252k");
  assert.equal(formatCompact(1500), "1.5k");
});

test("parseReceiptDate handles DD.MM.YYYY and ISO", () => {
  assert.equal(parseReceiptDate("15.11.2026 18:42"), "2026-11-15");
  assert.equal(parseReceiptDate("2026-11-03"), "2026-11-03");
  assert.equal(parseReceiptDate("03/11/26"), "2026-11-03");
  assert.equal(parseReceiptDate("45.13.2026"), null);
  assert.equal(parseReceiptDate(null), null);
});
