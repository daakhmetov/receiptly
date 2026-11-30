import type { CategoryId } from "./categories.ts";
import type { Receipt } from "./types.ts";
import { toISODate } from "./dates.ts";

/**
 * Generates ~3 months of realistic Almaty-style shopping history so the dashboard can be
 * explored without scanning anything. Deterministic (seeded) so screenshots are stable.
 */
type Product = [name: string, nameEn: string, price: number, category: CategoryId, weighed?: boolean];

const GROCERY: Product[] = [
  ["Молоко 2,5% 1л", "Milk 2.5%, 1 L", 649, "dairy"],
  ["Кефир 3,2% 900г", "Kefir, 900 g", 725, "dairy"],
  ["Айран 1л", "Ayran, 1 L", 560, "dairy"],
  ["Сыр Российский кг", "Cheese", 4890, "dairy", true],
  ["Творог 5% 400г", "Cottage cheese, 400 g", 990, "dairy"],
  ["Яйцо С1 10шт", "Eggs, 10 pcs", 1190, "dairy"],
  ["Масло сливочное 82% 180г", "Butter, 180 g", 1450, "dairy"],
  ["Хлеб пшеничный", "White bread", 260, "bakery"],
  ["Лепешка тандырная", "Tandoor flatbread", 300, "bakery"],
  ["Батон нарезной", "Sliced loaf", 290, "bakery"],
  ["Говядина мякоть кг", "Beef", 4600, "meat", true],
  ["Филе куриное кг", "Chicken breast", 2890, "meat", true],
  ["Фарш говяжий кг", "Minced beef", 3990, "meat", true],
  ["Колбаса докторская кг", "Bologna sausage", 3590, "meat", true],
  ["Казы 300г", "Kazy (horse sausage), 300 g", 2900, "meat"],
  ["Картофель кг", "Potatoes", 289, "produce", true],
  ["Лук репчатый кг", "Onions", 199, "produce", true],
  ["Морковь кг", "Carrots", 249, "produce", true],
  ["Огурцы кг", "Cucumbers", 1290, "produce", true],
  ["Помидоры кг", "Tomatoes", 1690, "produce", true],
  ["Яблоки Апорт кг", "Aport apples", 790, "produce", true],
  ["Бананы кг", "Bananas", 990, "produce", true],
  ["Рис 900г", "Rice, 900 g", 845, "pantry"],
  ["Гречка 900г", "Buckwheat, 900 g", 690, "pantry"],
  ["Макароны 400г", "Pasta, 400 g", 420, "pantry"],
  ["Масло подсолнечное 1л", "Sunflower oil, 1 L", 1090, "pantry"],
  ["Чай черный 100пак", "Black tea, 100 bags", 1990, "pantry"],
  ["Сахар 1кг", "Sugar, 1 kg", 520, "pantry"],
  ["Шоколад 100г", "Chocolate bar", 650, "snacks"],
  ["Печенье 300г", "Cookies, 300 g", 790, "snacks"],
  ["Чипсы 140г", "Crisps, 140 g", 890, "snacks"],
  ["Мороженое пломбир", "Ice cream", 450, "snacks"],
  ["Вода 1,5л", "Water, 1.5 L", 320, "drinks"],
  ["Сок яблочный 1л", "Apple juice, 1 L", 890, "drinks"],
  ["Coca-Cola 1л", "Coca-Cola, 1 L", 690, "drinks"],
  ["Порошок стиральный 3кг", "Laundry powder, 3 kg", 3990, "household"],
  ["Средство для посуды 500мл", "Dish soap, 500 ml", 890, "household"],
  ["Туалетная бумага 8шт", "Toilet paper, 8 rolls", 1590, "household"],
  ["Пакет", "Bag", 40, "household"],
  ["Зубная паста 100мл", "Toothpaste", 1290, "personal_care"],
  ["Шампунь 400мл", "Shampoo", 2890, "personal_care"],
];

const CAFE: Product[] = [
  ["Капучино 300мл", "Cappuccino", 1350, "eating_out"],
  ["Американо", "Americano", 990, "eating_out"],
  ["Круассан", "Croissant", 990, "eating_out"],
  ["Бизнес-ланч", "Set lunch", 2900, "eating_out"],
  ["Лагман", "Lagman", 2400, "eating_out"],
  ["Плов", "Plov", 2200, "eating_out"],
  ["Шашлык", "Shashlik", 2800, "eating_out"],
  ["Самса", "Samsa", 450, "eating_out"],
  ["Чай казахский", "Kazakh tea", 600, "eating_out"],
];

const PHARMACY: Product[] = [
  ["Витамин С", "Vitamin C", 1890, "personal_care"],
  ["Ибупрофен 200мг", "Ibuprofen", 690, "personal_care"],
  ["Капли для носа", "Nasal spray", 1490, "personal_care"],
  ["Крем для рук", "Hand cream", 1190, "personal_care"],
];

const GROCERY_STORES = ["Magnum", "Small", "Galmart", "Anvar"];
const CAFES = ["Coffee Boom", "Navat", "Del Papa", "Rumi"];
const PHARMACIES = ["Europharma", "Biosfera"];

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

export function demoReceipts(now = new Date(), months = 3): Receipt[] {
  const rand = rng(269);
  const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)];
  const out: Receipt[] = [];
  const start = new Date(now.getFullYear(), now.getMonth() - months, 1);
  let n = 0;

  const make = (date: Date, store: string, pool: Product[], count: number): Receipt => {
    const chosen = new Set<Product>();
    while (chosen.size < count) {
      const p = pick(pool);
      // Household and toiletries are bought less often than food.
      if ((p[3] === "household" || p[3] === "personal_care") && p[2] > 1000 && rand() < 0.75) continue;
      chosen.add(p);
    }
    const items = [...chosen].map(([name, nameEn, price, category, weighed]) => {
      const qty = weighed ? Math.round((0.3 + rand() * 1.4) * 1000) / 1000 : rand() < 0.2 ? 2 : 1;
      // Prices drift a little month to month, like real life.
      const unit = Math.round(price * (0.95 + rand() * 0.12));
      return { id: `d${n}-${name}`, name, nameEn, qty, price: Math.round(qty * unit), category };
    });
    const id = `demo-${n++}`;
    return { id, store, date: toISODate(date), currency: "KZT", items, printedTotal: null, source: "demo", createdAt: date.getTime() };
  };

  for (let d = new Date(start); d <= now; d.setDate(d.getDate() + 1)) {
    const dow = d.getDay();
    const isWeekend = dow === 0 || dow === 6;
    if (isWeekend && rand() < 0.75) out.push(make(new Date(d), pick(GROCERY_STORES.slice(0, 3)), GROCERY, 8 + Math.floor(rand() * 9)));
    else if (rand() < 0.28) out.push(make(new Date(d), pick(GROCERY_STORES), GROCERY, 2 + Math.floor(rand() * 5)));
    if (rand() < (isWeekend ? 0.45 : 0.22)) out.push(make(new Date(d), pick(CAFES), CAFE, 1 + Math.floor(rand() * 3)));
    if (rand() < 0.05) out.push(make(new Date(d), pick(PHARMACIES), PHARMACY, 1 + Math.floor(rand() * 2)));
  }
  return out.reverse();
}
