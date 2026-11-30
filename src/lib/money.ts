const SYMBOLS: Record<string, string> = { KZT: "₸", RUB: "₽", USD: "$", EUR: "€", KGS: "сом", UZS: "сўм" };

export function currencySymbol(code: string) {
  return SYMBOLS[code] ?? code;
}

function group(n: number) {
  return Math.trunc(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

/** 12 345 ₸ (decimals only when there are tiyn), symbol after the number like on KZ receipts. */
export function formatMoney(amount: number, currency = "KZT") {
  const neg = amount < 0;
  const abs = Math.abs(Math.round(amount * 100) / 100);
  const frac = Math.round((abs - Math.trunc(abs)) * 100);
  const sym = currencySymbol(currency);
  const num = group(abs) + (frac ? "," + String(frac).padStart(2, "0") : "");
  const out = currency === "USD" || currency === "EUR" ? `${sym}${num}` : `${num} ${sym}`;
  return neg ? `−${out}` : out;
}

/** Compact form for chart axes: 12k, 1.2M. */
export function formatCompact(amount: number) {
  const a = Math.abs(amount);
  if (a >= 1e6) return `${+(amount / 1e6).toFixed(1)}M`;
  if (a >= 1e3) return `${+(amount / 1e3).toFixed(a >= 1e4 ? 0 : 1)}k`;
  return String(Math.round(amount));
}

/**
 * Parses a receipt amount the way it's printed in Kazakhstan / Russia:
 * "1 290,00", "1.290,50", "1290.5", "2 499 ₸", "-150,00". Returns null if no number.
 */
export function parseAmount(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v !== "string") return null;
  let s = v.replace(/[\s  ]/g, "").replace(/[^\d.,\-−]/g, "").replace("−", "-");
  if (!/\d/.test(s)) return null;
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma > -1 && lastDot > -1) {
    // Whichever separator comes last is the decimal one.
    s = lastComma > lastDot ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if (lastComma > -1) {
    const many = s.indexOf(",") !== lastComma;
    const decimals = s.length - lastComma - 1;
    // "1,290,000" and "1,290" are thousands; "12,5" and "1290,00" are decimals.
    s = many || decimals === 3 ? s.replace(/,/g, "") : s.replace(",", ".");
  } else if (lastDot > -1 && s.indexOf(".") !== lastDot) {
    s = s.replace(/\./g, "");
  }
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : null;
}

export function round2(n: number) {
  return Math.round(n * 100) / 100;
}
