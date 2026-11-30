/**
 * Renders the sample receipts in src/lib/samples.ts to "photos" in public/samples/.
 * The images and the app's pre-scanned results come from the same data, so they always match.
 *
 *   node --experimental-strip-types scripts/render-samples.ts
 */
import { createRequire } from "node:module";
import { SAMPLES, lineTotal, sampleTotal, type Sample } from "../src/lib/samples.ts";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const W = 38;
const money = (n: number) =>
  (n < 0 ? "-" : "") +
  Math.abs(n)
    .toFixed(2)
    .replace(".", ",")
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
const qty = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(3).replace(".", ","));
const row = (l: string, r: string) => l + " ".repeat(Math.max(1, W - l.length - r.length)) + r;
const center = (s: string) => " ".repeat(Math.max(0, Math.floor((W - s.length) / 2))) + s;
const rule = "-".repeat(W);
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

function wrap(s: string, width: number) {
  const out: string[] = [];
  let line = "";
  for (const w of s.split(" ")) {
    if ((line + " " + w).trim().length > width) {
      out.push(line);
      line = w;
    } else line = (line + " " + w).trim();
  }
  if (line) out.push(line);
  return out;
}

function text(s: Sample) {
  const kk = s.lang === "kk";
  const [y, m, d] = s.date.split("-");
  const L: string[] = [];
  s.header.forEach((h, i) => wrap(h, W).forEach((w) => L.push(i === 0 ? `<b>${esc(center(w))}</b>` : esc(center(w)))));
  L.push(esc(center(kk ? "ФИСКАЛДЫҚ ЧЕК" : "ФИСКАЛЬНЫЙ ЧЕК")));
  L.push(esc(row(kk ? "Сату" : "Продажа", `№ ${1000 + s.lines.length * 37}`)));
  L.push(esc(row(`${d}.${m}.${y} ${s.time}`, kk ? "Кассир: Айгерім" : "Кассир: Асель Н.")));
  L.push(rule);
  s.lines.forEach((l, i) => {
    wrap(`${i + 1}. ${l.name}`, W).forEach((w, j) => L.push(esc(j ? "   " + w : w)));
    L.push(esc(row(`   ${qty(l.qty)} x ${money(l.unit)}`, `=${money(Math.round(l.qty * l.unit))}`)));
    if (l.discount) L.push(esc(row(kk ? "   Жеңілдік" : "   Скидка", `-${money(l.discount)}`)));
  });
  L.push(rule);
  const total = sampleTotal(s);
  L.push(`<b class="big">${esc(row(kk ? "БАРЛЫҒЫ:" : "ИТОГО:", money(total)))}</b>`);
  if (s.id === "darumen") L.push(esc(row("ҚҚС-сыз", "")));
  else L.push(esc(row(kk ? "оның ішінде ҚҚС 12%" : "в т.ч. НДС 12%", money(Math.round((total * 12) / 112 * 100) / 100))));
  L.push(esc(row(s.payment + ":", money(total))));
  L.push(rule);
  L.push(esc(row(kk ? "ФБ:" : "ФП:", "2849173650")));
  L.push(esc(row(kk ? "ТНН:" : "РНМ:", "010102345678")));
  L.push(esc(row(kk ? "ЗНН:" : "ЗНМ:", "SWK00412378")));
  L.push(esc(row("ОФД:", "АО \"Казахтелеком\"")));
  L.push('<span class="qr"></span>');
  L.push(esc(center(kk ? "САТЫП АЛҒАНЫҢЫЗҒА РАХМЕТ!" : "СПАСИБО ЗА ПОКУПКУ!")));
  return L.join("\n");
}

function html(s: Sample, rot: number) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  html,body{margin:0;height:100%}
  body{display:grid;place-items:center;overflow:hidden;
    background:radial-gradient(circle at 30% 20%,#6b5440,#3b2c20 70%);}
  body::before{content:"";position:fixed;inset:0;opacity:.35;
    background:repeating-linear-gradient(92deg,rgba(0,0,0,.18) 0 2px,transparent 2px 9px),repeating-linear-gradient(88deg,rgba(255,255,255,.05) 0 1px,transparent 1px 23px);}
  .r{position:relative;transform:rotate(${rot}deg);padding:34px 26px 46px;
    background:linear-gradient(180deg,#fbfaf6,#f1efe7 60%,#ebe8df);
    box-shadow:0 30px 50px rgba(0,0,0,.45),0 4px 10px rgba(0,0,0,.3);
    clip-path:polygon(0 0,100% 0,100% 100%,97% 99%,94% 100%,91% 99%,88% 100%,85% 99%,82% 100%,79% 99%,76% 100%,73% 99%,70% 100%,67% 99%,64% 100%,61% 99%,58% 100%,55% 99%,52% 100%,49% 99%,46% 100%,43% 99%,40% 100%,37% 99%,34% 100%,31% 99%,28% 100%,25% 99%,22% 100%,19% 99%,16% 100%,13% 99%,10% 100%,7% 99%,4% 100%,0 99%);}
  .r::after{content:"";position:absolute;inset:0;pointer-events:none;
    background:linear-gradient(115deg,rgba(255,255,255,.0) 40%,rgba(255,255,255,.35) 52%,rgba(0,0,0,.04) 60%,rgba(0,0,0,0) 75%);}
  pre{margin:0;font:21px/1.32 "DejaVu Sans Mono",monospace;color:#2b2b2e;filter:blur(.25px);letter-spacing:-.2px}
  b{font-weight:700;color:#18181b} .big{font-size:24px}
  .qr{display:block;width:120px;height:120px;margin:14px auto 10px;
    background:conic-gradient(#222 25%,#fff 0 50%,#222 0 75%,#fff 0) 0 0/24px 24px;opacity:.85;outline:8px solid #fbfaf6}
  </style></head><body><div class="r"><pre>${text(s)}</pre></div></body></html>`;
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 760, height: 1400 }, deviceScaleFactor: 1 });
const rots: Record<string, number> = { bereke: -1.6, dala: 1.2, darumen: -0.8 };
for (const s of SAMPLES) {
  await page.setContent(html(s, rots[s.id] ?? 0));
  const box = await page.locator(".r").boundingBox();
  const h = Math.ceil(box!.height + 140);
  await page.setViewportSize({ width: 760, height: h });
  await page.setContent(html(s, rots[s.id] ?? 0));
  await page.screenshot({ path: `public${s.image}`, type: "jpeg", quality: 82 });
  console.log(s.image, h, lineTotal(s.lines[0]));
}
await browser.close();
