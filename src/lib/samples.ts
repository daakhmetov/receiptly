import type { CategoryId } from "./categories.ts";
import type { ScanResult } from "./scan.ts";
import { round2 } from "./money.ts";

/**
 * Sample receipts that ship with the app, so it works without an API key.
 * The images in /public/samples are rendered from this same data (scripts/render-samples.ts),
 * and `scan` is what a correct AI reading of each image looks like.
 */
type Line = { name: string; nameEn: string; qty: number; unit: number; discount?: number; category: CategoryId };

export type Sample = {
  id: string;
  title: string;
  /** Store name as a person would say it (what the AI should return). */
  store: string;
  subtitle: string;
  image: string;
  /** Printed header lines (legal name, address...) for the rendered image. */
  header: string[];
  lang: "ru" | "kk";
  payment: string;
  /** Date printed on the receipt, YYYY-MM-DD. */
  date: string;
  time: string;
  lines: Line[];
};

export const SAMPLES: Sample[] = [
  {
    id: "bereke",
    title: "Supermarket",
    store: "Береке",
    subtitle: "Russian · 12 items · weighed produce and a discount",
    image: "/samples/bereke.jpg",
    header: ["СУПЕРМАРКЕТ «БЕРЕКЕ»", "ТОО \"Береке Ритейл\"", "БИН 180940012345", "г. Алматы, пр. Абая, 52"],
    lang: "ru",
    payment: "Банковская карта",
    date: "2026-11-29",
    time: "18:42",
    lines: [
      { name: "Молоко Food Master 2,5% 1л", nameEn: "Milk 2.5%, 1 L", qty: 2, unit: 649, category: "dairy" },
      { name: "Кефир Lactel 3,2% 900г", nameEn: "Kefir 3.2%, 900 g", qty: 1, unit: 725, category: "dairy" },
      { name: "Яйцо куриное С1 10шт", nameEn: "Eggs, 10 pcs", qty: 1, unit: 1190, category: "dairy" },
      { name: "Хлеб Бородинский 400г", nameEn: "Rye bread, 400 g", qty: 1, unit: 390, category: "bakery" },
      { name: "Бедро куриное охл. кг", nameEn: "Chicken thighs", qty: 1.236, unit: 2390, category: "meat" },
      { name: "Картофель кг", nameEn: "Potatoes", qty: 2.15, unit: 289, category: "produce" },
      { name: "Помидоры розовые кг", nameEn: "Pink tomatoes", qty: 0.874, unit: 1690, category: "produce" },
      { name: "Бананы кг", nameEn: "Bananas", qty: 1.102, unit: 990, category: "produce" },
      { name: "Рис Кубань круглый 900г", nameEn: "Round rice, 900 g", qty: 1, unit: 845, category: "pantry" },
      { name: "Шоколад Казахстанский 100г", nameEn: "Kazakhstan chocolate bar", qty: 2, unit: 650, discount: 200, category: "snacks" },
      { name: "Вода Тассай б/г 1,5л", nameEn: "Still water, 1.5 L", qty: 2, unit: 320, category: "drinks" },
      { name: "Пакет майка", nameEn: "Plastic bag", qty: 1, unit: 40, category: "household" },
    ],
  },
  {
    id: "dala",
    title: "Coffee shop",
    store: "Dala Coffee",
    subtitle: "Kazakh · cafe order, paid with Kaspi",
    image: "/samples/dala.jpg",
    header: ["DALA COFFEE", "ЖШС \"Дала Кофе\"", "БСН 210340056789", "Астана қ., Қабанбай батыр д-лы, 11"],
    lang: "kk",
    payment: "Kaspi QR",
    date: "2026-11-27",
    time: "09:17",
    lines: [
      { name: "Латте 350 мл", nameEn: "Latte, 350 ml", qty: 2, unit: 1450, category: "eating_out" },
      { name: "Круассан бадам", nameEn: "Almond croissant", qty: 1, unit: 1290, category: "eating_out" },
      { name: "Чизкейк Сан-Себастьян", nameEn: "San Sebastian cheesecake", qty: 1, unit: 1890, category: "eating_out" },
      { name: "Бауырсақ (5 дана)", nameEn: "Baursaks, 5 pcs", qty: 1, unit: 750, category: "eating_out" },
      { name: "Су газсыз 0,5л", nameEn: "Still water, 0.5 L", qty: 1, unit: 390, category: "drinks" },
    ],
  },
  {
    id: "darumen",
    title: "Pharmacy",
    store: "Дәрумен",
    subtitle: "Kazakh + Russian · health and household",
    image: "/samples/darumen.jpg",
    header: ["ДӘРУМЕН ДӘРІХАНАСЫ", "ЖК \"Сейітова А.Б.\"", "ЖСН 900512400321", "Шымкент қ., Тәуке хан д-лы, 7"],
    lang: "kk",
    payment: "Банк картасы",
    date: "2026-11-24",
    time: "20:05",
    lines: [
      { name: "Витамин D3 2000 МЕ №60", nameEn: "Vitamin D3, 60 caps", qty: 1, unit: 3890, category: "personal_care" },
      { name: "Парацетамол 500мг №20", nameEn: "Paracetamol 500 mg, 20 tabs", qty: 1, unit: 420, category: "personal_care" },
      { name: "Зубная паста Splat 100мл", nameEn: "Toothpaste, 100 ml", qty: 1, unit: 1650, category: "personal_care" },
      { name: "Шампунь Head&Shoulders 400мл", nameEn: "Shampoo, 400 ml", qty: 1, unit: 3290, category: "personal_care" },
      { name: "Салфетки влажные 72шт", nameEn: "Wet wipes, 72 pcs", qty: 2, unit: 590, category: "household" },
      { name: "Пластырь бактериц. 10шт", nameEn: "Plasters, 10 pcs", qty: 1, unit: 310, category: "personal_care" },
    ],
  },
];

export function lineTotal(l: Line) {
  // Shops in Kazakhstan round each line to whole tenge.
  return Math.round(l.qty * l.unit) - (l.discount ?? 0);
}

export function sampleTotal(s: Sample) {
  return round2(s.lines.reduce((t, l) => t + lineTotal(l), 0));
}

/** The result a correct AI reading of the sample image produces (used when no API key is set). */
export function sampleScan(s: Sample): ScanResult {
  return {
    isReceipt: true,
    store: s.store,
    date: s.date,
    currency: "KZT",
    total: sampleTotal(s),
    items: s.lines.map((l) => ({ name: l.name, nameEn: l.nameEn, qty: l.qty, price: lineTotal(l), category: l.category })),
  };
}
