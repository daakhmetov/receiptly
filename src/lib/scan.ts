import { z } from "zod";
import { CATEGORY_IDS, isCategory, type CategoryId } from "./categories.ts";
import { parseAmount } from "./money.ts";
import { parseReceiptDate } from "./dates.ts";

export type ScanItem = {
  name: string;
  nameEn: string;
  qty: number;
  /** Line total actually paid. */
  price: number;
  /** Price per unit/kg as printed, if the model reported it. Used to double-check `price`. */
  unitPrice?: number | null;
  /** Discount printed for this line (positive number). */
  discount?: number | null;
  category: CategoryId;
};

/** What the vision model is asked to return, before it becomes a Receipt. */
export type ScanResult = {
  isReceipt: boolean;
  store: string;
  date: string | null;
  currency: string;
  items: ScanItem[];
  total: number | null;
};

const amount = z.preprocess((v) => parseAmount(v), z.number().nullable());
const text = z.preprocess((v) => (v == null ? "" : String(v).trim()), z.string());

const ItemSchema = z.object({
  name: text,
  nameEn: text.optional(),
  qty: z.preprocess((v) => parseAmount(v) ?? 1, z.number()),
  price: amount,
  unitPrice: amount.optional(),
  discount: amount.optional(),
  category: z.preprocess((v) => (isCategory(v) ? v : "other"), z.enum(CATEGORY_IDS)),
});

/** Lenient on purpose: models write "1 290,00" or "15.11.2026", and we normalize it here. */
export const ScanSchema = z.object({
  isReceipt: z.preprocess((v) => v !== false && v !== "false", z.boolean()),
  store: text,
  date: z.preprocess((v) => parseReceiptDate(v), z.string().nullable()),
  currency: z.preprocess((v) => (typeof v === "string" && /^[A-Za-z]{3}$/.test(v.trim()) ? v.trim().toUpperCase() : "KZT"), z.string()),
  items: z.array(ItemSchema).default([]),
  total: amount.optional(),
});

export function parseScan(json: unknown): ScanResult | null {
  const r = ScanSchema.safeParse(json);
  if (!r.success) return null;
  const d = r.data;
  return {
    isReceipt: d.isReceipt,
    store: d.store || "Unknown store",
    date: d.date,
    currency: d.currency,
    total: d.total ?? null,
    items: d.items
      .filter((i) => i.name && i.price != null)
      .map((i) => ({
        name: i.name,
        nameEn: i.nameEn || i.name,
        qty: i.qty > 0 ? i.qty : 1,
        price: i.price as number,
        unitPrice: i.unitPrice ?? null,
        discount: i.discount != null ? Math.abs(i.discount) : null,
        category: i.category,
      })),
  };
}

export const SCAN_PROMPT = `You read photos of shop and cafe receipts, mostly from Kazakhstan. The text is usually Russian or Kazakh (Cyrillic), sometimes English. Typical stores: Magnum, Small, Galmart, Anvar, Arzan, Sulpak, Technodom, pharmacies, cafes.

Return ONLY a JSON object of this exact shape:
{
  "isReceipt": boolean,
  "store": string,
  "date": "YYYY-MM-DD" | null,
  "currency": "KZT",
  "items": [{"name": string, "nameEn": string, "qty": number, "unitPrice": number, "discount": number, "price": number, "category": string}],
  "total": number | null
}

Rules:
- "store": the shop or brand name as a customer would say it (e.g. "Magnum", not the legal entity "ТОО Magnum Cash&Carry"). If only the legal entity is printed, use it without "ТОО"/"ИП"/"ЖШС".
- "date": the purchase date. Receipts print DD.MM.YYYY (e.g. 15.11.2026 -> "2026-11-15"). null if unreadable.
- "currency": ISO code. ₸, тг, тенге, теңге = "KZT". Default "KZT".
- "items": one entry per purchased product line, in receipt order.
  - "name": the product name exactly as printed (keep the original language and abbreviations).
  - "nameEn": a short, natural English name a person would recognise ("Milk 2.5% 1 L", "Chicken thighs", "Bread, white loaf").
  - "qty": quantity or weight (e.g. 0.532 for kg). 1 if not shown.
  - "unitPrice": the price per unit or per kg as printed (the number after "x").
  - "discount": the discount printed for this line (Скидка / Жеңілдік), as a positive number; 0 if none.
  - "price": the LINE TOTAL actually paid for that line = qty x unitPrice - discount. On many receipts the line total is printed after "=".
  - If a discount clearly belongs to the line above it, put it in that line's "discount" (do not make a separate item). Only a discount on the whole receipt becomes its own item, with a negative price and category "other".
- NUMBERS: receipts in Kazakhstan use a SPACE as the thousands separator and a COMMA for decimals. "1 190,00" is 1190 and "=1 091,00" is 1091 (the "=" only marks the line total). The digit before the space is part of the number: never drop it, "1 190,00" is NOT 190. Output plain JSON numbers without separators.
- Check your arithmetic: for every line, qty x unitPrice - discount must equal price, and the prices must add up to the total. If they don't, re-read the digits.
  - Do NOT include: totals (Итого, Всего, Барлығы, Жиыны), subtotals, VAT/НДС/ҚҚС lines, payment lines (Наличные, Карта, Банковская карта, Kaspi, Halyk, Сдача, Получено), bonus points, fiscal data (ФП, ФПД, РНМ, ЗНМ, ИНК, БИН, ИИН, ККМ, чек №), cashier, address, QR text.
- "category": exactly one of: ${CATEGORY_IDS.join(", ")}.
  produce = fruit, vegetables, herbs (картофель, лук, помидоры, огурцы, яблоки, бананы, зелень)
  meat = meat, poultry, fish, sausages, deli meat (курица, говядина, конина, баранина, фарш, колбаса, сосиски, рыба, казы)
  dairy = milk, kefir, ayran, kurt, cheese, tvorog, yogurt, sour cream, butter, eggs (молоко, кефир, айран, сыр, творог, сметана, масло сливочное, яйца)
  bakery = bread, baursaks, lepyoshka, buns, cakes from a bakery (хлеб, батон, нан, лепешка, булочка)
  pantry = rice, buckwheat, pasta, flour, sugar, salt, oil, tea, coffee beans, canned food, sauces, spices, cereal
  snacks = chocolate, candy, cookies, chips, nuts, ice cream, desserts
  drinks = water, juice, soda, energy drinks, beer, wine, spirits
  eating_out = anything ordered at a cafe, restaurant, coffee shop or fast food, and ready-to-eat meals
  household = cleaning, detergents, paper towels, toilet paper, bags (пакет), dishes, batteries, small home goods
  personal_care = pharmacy, medicine, vitamins, shampoo, soap, toothpaste, cosmetics, diapers
  other = anything else, deposits, services, unclear lines
- "total": the final amount paid (Итого / Барлығы / К оплате), or null if not visible.
- Never invent items or prices you cannot read. If a line is partly unreadable, give your best reading of the name and only include it if the price is readable.
- If the image is not a receipt, return {"isReceipt": false, "store": "", "date": null, "currency": "KZT", "items": [], "total": null}.`;

/** Second pass, used only when the first reading doesn't add up to the printed total. */
export function recheckPrompt(previous: ScanResult, sum: number) {
  return `${SCAN_PROMPT}

You already read this receipt once, but the item prices add up to ${sum} while the printed total is ${previous.total}, so at least one line was misread, missed or counted twice.
Re-read the image line by line, paying special attention to numbers with a space as thousands separator ("1 190,00" = 1190) and to discounts. Then return the complete corrected JSON in the same format.

Your previous reading:
${JSON.stringify({ ...previous, isReceipt: undefined })}`;
}
