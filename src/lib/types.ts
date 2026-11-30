import type { CategoryId } from "./categories.ts";

export type Item = {
  id: string;
  /** Name exactly as printed on the receipt (often Russian or Kazakh). */
  name: string;
  /** Short English name, written by the AI. */
  nameEn: string;
  qty: number;
  /** Line total in the receipt currency, after any per-item discount. */
  price: number;
  category: CategoryId;
  /** Category came from a correction the user made earlier, not from the AI. */
  learned?: boolean;
};

export type Receipt = {
  id: string;
  store: string;
  /** YYYY-MM-DD */
  date: string;
  currency: string;
  items: Item[];
  /** Total printed on the receipt, if it could be read. */
  printedTotal: number | null;
  /** Small JPEG data URL of the photo. */
  thumb?: string;
  source: "scan" | "sample" | "demo";
  createdAt: number;
};

export type Settings = {
  /** Monthly budget in the main currency; 0 = not set. */
  budget: number;
  currency: string;
};

export type Data = {
  version: 1;
  receipts: Receipt[];
  settings: Settings;
  /** Learned category corrections: normalized item name -> category. */
  rules: Record<string, CategoryId>;
};

export const EMPTY_DATA: Data = {
  version: 1,
  receipts: [],
  settings: { budget: 300000, currency: "KZT" },
  rules: {},
};
