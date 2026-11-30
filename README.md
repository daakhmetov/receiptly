# Receiptly: AI receipt scanner & budget

Snap a photo of a shop receipt. An **AI vision model reads every line**, translates it, sorts each item into a **spending category** and checks the math against the printed total. Monthly charts then show **where your money actually goes**. Built for receipts from **Kazakhstan** (Russian and Kazakh text, tenge, Magnum / Small / Galmart style fiscal receipts) and runs for **$0** on Groq's free tier + Vercel Hobby.

<p align="center"><img src="docs/demo.gif" alt="Receiptly walkthrough: scan a sample receipt, fix a category, see the monthly dashboard" width="300"></p>

> No receipt or API key? The app ships with **3 sample receipts** (supermarket, coffee shop, pharmacy) and **3 months of demo data**, so everything can be explored without a key. The walkthrough above uses the sample's pre-scanned result; with `GROQ_API_KEY` set, the same image is read live by the model.

| Scan | Check & fix | Monthly overview | Where it went |
|---|---|---|---|
| ![Scan sheet](docs/scan.png) | ![Review screen](docs/review.png) | ![Overview](docs/overview.png) | ![Categories](docs/categories.png) |

## Features

- 📸 **Scan with the camera or pick from the gallery.** Photos are downscaled in the browser first (12 MB phone photo → ~0.5 MB), so scans are fast and fit Vercel's request limit
- 🤖 **AI reads every item**: store, date, each line's name, quantity (incl. weighed items like `1,236 кг`), line total, discounts and the printed total
- 🌍 **Russian, Kazakh and English receipts.** The original line (`Бедро куриное охл. кг`) is kept, with a clean English name next to it (`Chicken thighs`)
- 🗂️ **11 spending categories** assigned per item, not per receipt, so one supermarket trip splits into dairy, meat, snacks, household…
- ✅ **Math check**: if the items don't add up to the printed `ИТОГО / БАРЛЫҒЫ`, the app flags it and offers to add the difference as a line
- 🧠 **Learns from your corrections**: change "Ayran" from Drinks to Dairy once, and future scans of `АЙРАН 0,5л` get it right automatically
- 📊 **Dashboard**: spent this month vs budget, running-total chart vs last month, category breakdown (tap to see the items), last 6 months, top stores, plain-language insights ("13% more than the same 30 days of October")
- 🔎 **Search across receipts in any language** (`молоко` or `milk`), edit or delete any receipt
- 📤 **Export to CSV** (opens correctly in Excel with Cyrillic) and JSON backup
- 📱 **Installable PWA**, mobile-first, works offline for browsing
- 🔒 **No account, no database**: data stays in your browser's `localStorage`; photos are sent to the AI once and never stored on a server
- 💸 **$0 to run**: one free Groq key

## How it works

```
Browser                                         Next.js route /api/scan                 Groq (free tier)
───────                                         ───────────────────────                 ────────────────
photo ─► canvas resize (2000px JPEG) ──POST──►  1. validate type/size, per-IP limit
         + 480px thumbnail kept locally          2. prompt + image ───────────────────►  vision LLM
                                                 3. strip <think>, extract JSON   ◄────  (qwen3.8-27b)
                                                 4. Zod schema: coerce "1 290,00" → 1290,
                                                    "29.11.2026" → 2026-11-29, unknown category → other
                                                 5. fix lines where qty × price ≠ line total;
                                                    still ≠ printed total? re-read once ──►
review screen ◄── apply learned rules ◄─ JSON ◄─ 6. return { store, date, items[], total }
  │  reconcile items vs printed total
  ▼
localStorage ─► stats (by category / day / month / store) ─► SVG charts
```

| Layer | Tech |
|---|---|
| Framework | Next.js 16 (App Router, Route Handlers), React 19, TypeScript |
| Styling | Tailwind CSS 4 |
| AI | Open-weight vision model on **Groq** (OpenAI-compatible API, JSON mode), validated with **Zod** |
| Charts | Hand-written SVG (no chart library), with hover/drag tooltips |
| Storage | Browser `localStorage` |
| Tests | Node's built-in test runner (`node --test`), no extra deps |
| Hosting | Vercel (Hobby) |

Key files:

- [`src/lib/scan.ts`](src/lib/scan.ts): the prompt (KZ receipt rules, category definitions with Russian examples) and the lenient Zod schema
- [`src/lib/groq.ts`](src/lib/groq.ts): Groq call, model fallback, JSON extraction, error mapping
- [`src/app/api/scan/route.ts`](src/app/api/scan/route.ts): validation, size limit, rate limit
- [`src/lib/receipt.ts`](src/lib/receipt.ts): total reconciliation and learned category rules
- [`src/lib/stats.ts`](src/lib/stats.ts): all dashboard numbers (pure functions, unit-tested)
- [`src/lib/money.ts`](src/lib/money.ts): parsing `1 290,00` / `1.290,50` / `2 499 тг` and formatting `12 345 ₸`
- [`src/components/`](src/components/): UI (scan sheet, review screen, overview, charts)

### Design decisions

- **Per-item categories, not per-receipt.** A Magnum receipt is groceries *and* household *and* snacks. Categorising each line is what makes the breakdown useful, and it's where an LLM beats rule-based apps.
- **Never trust the model's numbers blindly.** Vision models misread receipt numbers in a typical way: `=1 190,00` (space as thousands separator) comes back as `190`. So the model also returns each line's quantity, unit price and discount, and the server runs three checks:
  1. **Arithmetic repair**: a line whose total disagrees with `qty × unit price − discount` is corrected, but only if that brings the receipt closer to the printed total.
  2. **Re-read pass**: if the items still don't add up to the printed `ИТОГО`, the model is shown its own reading and the gap and asked to re-read the image once. The reading closer to the total wins.
  3. **User check**: any remaining mismatch is shown on the review screen instead of being silently saved.
- **The user's corrections beat the model.** Corrections are stored as rules keyed on a normalised item name (lowercase, no sizes/units/digits, `ё → е`), so `Молоко 2,5% 1л` and `МОЛОКО 3,2% 0,9Л` share one rule. Cheap, transparent, and no extra AI calls.
- **Free by default and resilient to model churn.** Groq retires models regularly. If the configured model is gone, the server asks Groq which models the key can use and switches to the next vision model on the list.
- **Image prep on the client.** Downscaling in a canvas keeps uploads ~0.5 MB (Vercel's limit is 4.5 MB), speeds up the model and saves free-tier tokens. Only a 480 px thumbnail is stored; if `localStorage` fills up, older thumbnails are dropped first.
- **Works without a key.** Sample receipts are rendered from the same data as their expected results ([`scripts/render-samples.ts`](scripts/render-samples.ts)), so the demo is always consistent, and a unit test checks each sample adds up.
- **No backend storage** keeps it private, free and simple. Cloud sync is on the roadmap.

## Built with AI

This project was built with **Claude Code** as a pair programmer. My workflow:

1. Wrote a short spec (photo → AI reads items → categories → monthly charts; KZ receipts; $0) and had Claude Code plan the architecture.
2. Built the core as pure, tested functions first (money/date parsing, reconciliation, learned rules, stats), then the API route, then the UI.
3. Used type-checking, ESLint, unit tests and production builds as the feedback loop after each change, and tested the full flow in headless Chrome, including a mock Groq server to exercise model fallback and messy model output.
4. Generated the sample receipt images, screenshots and GIF with Playwright scripts.
5. Reviewed the code myself and tested it with real receipts.

<!-- Add your own notes here: what you changed by hand, which receipts were tricky, what you learned about prompting vision models. -->

## Run it locally

Requirements: Node.js 20+ and (optionally) a free [Groq API key](https://console.groq.com/keys), no credit card needed.

```bash
git clone https://github.com/daakhmetov/receiptly.git
cd receiptly
npm install
cp .env.example .env.local   # paste your GROQ_API_KEY (or leave empty for demo mode)
npm run dev
```

Open http://localhost:3000 on your phone (same Wi-Fi, use your computer's IP) or in desktop Chrome with device emulation.

```bash
npm test        # unit tests
npm run lint
npm run build
```

### Environment variables

| Variable | Required | Description |
|---|---|---|
| `GROQ_API_KEY` | for live scanning | Free key from Groq. Without it, the app runs in demo mode (sample receipts + demo data) |
| `GROQ_VISION_MODEL` | no | Defaults to `qwen/qwen3.8-27b`. If Groq retires it, another vision model is picked automatically |
| `SCAN_LIMIT_PER_10_MIN` | no | Scans allowed per IP per 10 minutes (default 15), to protect the free quota on a public deploy |

## Deploy to Vercel (free)

1. Import the repo at [vercel.com/new](https://vercel.com/new) on the free **Hobby** plan.
2. Add `GROQ_API_KEY` under **Environment Variables**.
3. Deploy, then open the URL on your phone and "Add to Home Screen". Camera capture needs HTTPS, which Vercel provides.

## Roadmap

- [ ] Multi-currency with exchange rates (trips abroad)
- [ ] Price history per product ("milk got 12% more expensive at Magnum")
- [ ] Sign-in and cloud sync (Supabase), with receipt photos in storage
- [ ] Kaspi / bank statement import to catch purchases without a receipt
- [ ] Budgets per category with alerts

## License

MIT
