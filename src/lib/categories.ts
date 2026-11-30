/** Spending categories. The AI picks one per line item; the user can change it. */
export const CATEGORIES = [
  { id: "produce", label: "Fruit & veg", emoji: "🥦" },
  { id: "meat", label: "Meat & fish", emoji: "🥩" },
  { id: "dairy", label: "Dairy & eggs", emoji: "🥛" },
  { id: "bakery", label: "Bread & bakery", emoji: "🍞" },
  { id: "pantry", label: "Pantry", emoji: "🍚" },
  { id: "snacks", label: "Snacks & sweets", emoji: "🍫" },
  { id: "drinks", label: "Drinks", emoji: "🧃" },
  { id: "eating_out", label: "Cafes & ready food", emoji: "☕" },
  { id: "household", label: "Household", emoji: "🧽" },
  { id: "personal_care", label: "Health & beauty", emoji: "🧴" },
  { id: "other", label: "Other", emoji: "🧾" },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];

export const CATEGORY_IDS = CATEGORIES.map((c) => c.id) as [CategoryId, ...CategoryId[]];

const BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c])) as Record<CategoryId, (typeof CATEGORIES)[number]>;

export function category(id: CategoryId) {
  return BY_ID[id] ?? BY_ID.other;
}

export function isCategory(v: unknown): v is CategoryId {
  return typeof v === "string" && v in BY_ID;
}
