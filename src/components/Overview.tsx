"use client";

import { useState } from "react";
import type { Data, Receipt } from "@/lib/types";
import { category } from "@/lib/categories";
import { formatDate, monthKey, monthName, shiftMonth, today } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { receiptTotal } from "@/lib/receipt";
import { byCategory, cumulativeByDay, insights, monthlyTotals, projectMonthEnd, receiptsIn, topStores, totalOf } from "@/lib/stats";
import { demoReceipts } from "@/lib/demo";
import { MonthBars, PaceChart } from "./charts";
import { Icon, icons } from "./ui";

export function Overview({
  data,
  month,
  setMonth,
  onScan,
  onOpen,
  onSettings,
  update,
}: {
  data: Data;
  month: string;
  setMonth: (m: string) => void;
  onScan: () => void;
  onOpen: (r: Receipt) => void;
  onSettings: () => void;
  update: (fn: (d: Data) => Data) => void;
}) {
  const [openCat, setOpenCat] = useState<string | null>(null);
  const cur = data.settings.currency;
  const budget = data.settings.budget;
  const now = today();
  const thisMonth = monthKey(now);
  const isCurrent = month === thisMonth;
  const isFuture = month > thisMonth;
  const day = isCurrent ? Number(now.slice(8, 10)) : 31;

  const receipts = receiptsIn(data.receipts, month).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  const spent = totalOf(receipts);
  const cats = byCategory(receipts);
  const facts = insights(data.receipts, month, day);
  const projected = isCurrent ? projectMonthEnd(spent, day, month) : null;

  if (data.receipts.length === 0) {
    return (
      <div>
        <Header onSettings={onSettings} />
        <section className="mt-6 rounded-3xl bg-gradient-to-b from-emerald-400/15 to-zinc-900/40 p-6 text-center ring-1 ring-emerald-400/20">
          <div className="mx-auto grid size-16 place-items-center rounded-2xl bg-emerald-400 text-zinc-950">
            <Icon d={icons.receipt} className="size-9" />
          </div>
          <h2 className="mt-4 text-2xl font-bold leading-tight">Snap a receipt.<br />AI does the bookkeeping.</h2>
          <p className="mt-2 text-sm text-zinc-400">
            Every item is read, translated and sorted into categories, so you see exactly where your money goes each month. Works with receipts in
            Russian, Kazakh and English.
          </p>
          <button onClick={onScan} className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-400 py-3.5 font-semibold text-zinc-950">
            <Icon d={icons.camera} /> Scan a receipt
          </button>
          <button
            onClick={() => update((d) => ({ ...d, receipts: demoReceipts() }))}
            className="mt-2 w-full rounded-2xl py-3 text-sm font-medium text-zinc-300 ring-1 ring-zinc-700 hover:bg-zinc-900"
          >
            Explore with 3 months of demo data
          </button>
        </section>
        <ol className="mt-6 space-y-3 px-1 text-sm text-zinc-400">
          {[
            ["📸", "Take a photo or pick one from your gallery"],
            ["🤖", "An AI vision model reads every line, price and the total"],
            ["🗂️", "Items are translated and sorted into 11 categories you can fix"],
            ["📊", "Monthly charts show where your money goes"],
          ].map(([e, t]) => (
            <li key={t} className="flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-xl bg-zinc-900 text-lg">{e}</span>
              {t}
            </li>
          ))}
        </ol>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Header onSettings={onSettings} />

      <div className="flex items-center justify-between">
        <button onClick={() => setMonth(shiftMonth(month, -1))} className="rounded-full p-2 text-zinc-400 hover:bg-zinc-900" aria-label="Previous month">
          <Icon d={icons.chevronLeft} />
        </button>
        <span className="font-medium">
          {monthName(month)} {month.slice(0, 4)}
        </span>
        <button
          onClick={() => setMonth(shiftMonth(month, 1))}
          disabled={isCurrent || isFuture}
          className="rounded-full p-2 text-zinc-400 hover:bg-zinc-900 disabled:opacity-30"
          aria-label="Next month"
        >
          <Icon d={icons.chevronRight} />
        </button>
      </div>

      <section className="rounded-3xl bg-zinc-900/70 p-5 ring-1 ring-zinc-800">
        <div className="text-sm text-zinc-400">Spent in {monthName(month)}</div>
        <div className="mt-1 text-4xl font-bold tracking-tight">{formatMoney(spent, cur)}</div>
        {budget > 0 && <BudgetBar spent={spent} budget={budget} currency={cur} />}
        <div className="mt-3 space-y-1 text-sm text-zinc-400">
          {facts.change != null && facts.hasLast && (
            <p className="flex items-center gap-1.5">
              <Icon
                d={facts.change > 0 ? icons.arrowUp : icons.arrowDown}
                className={`size-4 ${facts.change > 0 ? "text-amber-300" : "text-emerald-300"}`}
              />
              <span>
                <b className="text-zinc-200">{Math.abs(Math.round(facts.change * 100))}% {facts.change > 0 ? "more" : "less"}</b> than{" "}
                {isCurrent ? `the same ${day} days of` : ""} {monthName(shiftMonth(month, -1))}
              </span>
            </p>
          )}
          {facts.biggest && facts.hasLast && (
            <p>
              {category(facts.biggest.id).emoji} {category(facts.biggest.id).label} grew the most:{" "}
              <b className="text-zinc-200">+{formatMoney(facts.biggest.delta, cur)}</b>
            </p>
          )}
          {projected != null && spent > 0 && day < 28 && (
            <p>
              On pace for about <b className="text-zinc-200">{formatMoney(Math.round(projected / 1000) * 1000, cur)}</b> by month end
            </p>
          )}
        </div>
      </section>

      {receipts.length === 0 ? (
        <p className="rounded-3xl bg-zinc-900/40 p-6 text-center text-sm text-zinc-500 ring-1 ring-zinc-800">No receipts in {monthName(month)} yet.</p>
      ) : (
        <>
          <Card title="Running total">
            <PaceChart
              current={cumulativeByDay(data.receipts, month, isCurrent ? day : undefined)}
              previous={cumulativeByDay(data.receipts, shiftMonth(month, -1))}
              budget={budget}
              currency={cur}
              month={month}
            />
          </Card>

          <Card title="Where it went" right={`${cats.length} categories`}>
            <ul className="-mx-1 space-y-1">
              {cats.map((c) => {
                const meta = category(c.id);
                const open = openCat === c.id;
                return (
                  <li key={c.id}>
                    <button onClick={() => setOpenCat(open ? null : c.id)} className="w-full rounded-xl px-1 py-1.5 text-left hover:bg-zinc-800/40" aria-expanded={open}>
                      <div className="flex items-center gap-2 text-sm">
                        <span className="w-6 text-center text-base">{meta.emoji}</span>
                        <span className="flex-1 truncate">{meta.label}</span>
                        <span className="tabular-nums text-zinc-500">{Math.round(c.share * 100)}%</span>
                        <span className="w-24 text-right font-medium tabular-nums">{formatMoney(c.total, cur)}</span>
                      </div>
                      <div className="ml-8 mt-1.5 h-1.5 rounded-full bg-zinc-800">
                        <div className="h-full rounded-full bg-[#338ced]" style={{ width: `${Math.max(2, (c.total / cats[0].total) * 100)}%` }} />
                      </div>
                    </button>
                    {open && (
                      <ul className="animate-fade-up mb-2 ml-9 mt-1 space-y-1 border-l border-zinc-800 pl-3 text-sm">
                        {c.items.slice(0, 8).map((i) => (
                          <li key={i.receipt.id + i.id}>
                            <button onClick={() => onOpen(i.receipt)} className="flex w-full justify-between gap-2 text-left text-zinc-400 hover:text-zinc-200">
                              <span className="truncate">
                                {i.nameEn} <span className="text-zinc-600">· {i.receipt.store}, {formatDate(i.receipt.date)}</span>
                              </span>
                              <span className="shrink-0 tabular-nums">{formatMoney(i.price, cur)}</span>
                            </button>
                          </li>
                        ))}
                        {c.items.length > 8 && <li className="text-xs text-zinc-600">+{c.items.length - 8} more</li>}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
        </>
      )}

      <Card title="Last 6 months">
        <MonthBars months={monthlyTotals(data.receipts, month, 6)} selected={month} budget={budget} currency={cur} onSelect={setMonth} />
      </Card>

      {receipts.length > 0 && (
        <Card title="Top stores">
          <ul className="space-y-2.5">
            {topStores(receipts).map((s) => (
              <li key={s.store} className="flex items-center gap-3 text-sm">
                <span className="grid size-9 place-items-center rounded-xl bg-zinc-800 font-semibold text-zinc-300">{s.store.slice(0, 1).toUpperCase()}</span>
                <span className="flex-1">
                  <span className="block">{s.store}</span>
                  <span className="text-xs text-zinc-500">
                    {s.visits} {s.visits === 1 ? "visit" : "visits"}
                  </span>
                </span>
                <span className="font-medium tabular-nums">{formatMoney(s.total, cur)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {receipts.length > 0 && (
        <Card title="Latest receipts">
          <ul className="-mx-2">
            {receipts.slice(0, 4).map((r) => (
              <ReceiptRow key={r.id} r={r} currency={cur} onOpen={onOpen} />
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

function Header({ onSettings }: { onSettings: () => void }) {
  return (
    <header className="flex items-center justify-between">
      <div className="flex items-center gap-2">
        <span className="grid size-8 place-items-center rounded-lg bg-emerald-400 text-zinc-950">
          <Icon d={icons.receipt} className="size-5" />
        </span>
        <span className="text-lg font-bold tracking-tight">Receiptly</span>
      </div>
      <button onClick={onSettings} className="rounded-full p-2 text-zinc-400 hover:bg-zinc-900" aria-label="Settings">
        <Icon d={icons.settings} />
      </button>
    </header>
  );
}

function BudgetBar({ spent, budget, currency }: { spent: number; budget: number; currency: string }) {
  const pct = spent / budget;
  const over = pct > 1;
  const tone = over ? "bg-red-400" : pct > 0.85 ? "bg-amber-300" : "bg-emerald-400";
  return (
    <div className="mt-4">
      <div className="h-2.5 overflow-hidden rounded-full bg-zinc-800">
        <div className={`h-full rounded-full ${tone}`} style={{ width: `${Math.min(100, pct * 100)}%` }} />
      </div>
      <div className="mt-1.5 flex justify-between text-xs">
        <span className={over ? "flex items-center gap-1 text-red-300" : "text-zinc-400"}>
          {over && <Icon d={icons.alert} className="size-3.5" />}
          {over ? `${formatMoney(spent - budget, currency)} over budget` : `${formatMoney(budget - spent, currency)} left`}
        </span>
        <span className="text-zinc-500">
          {Math.round(pct * 100)}% of {formatMoney(budget, currency)}
        </span>
      </div>
    </div>
  );
}

export function Card({ title, right, children }: { title: string; right?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl bg-zinc-900/70 p-4 ring-1 ring-zinc-800">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="font-semibold">{title}</h2>
        {right && <span className="text-xs text-zinc-500">{right}</span>}
      </div>
      {children}
    </section>
  );
}

export function ReceiptRow({ r, currency, onOpen }: { r: Receipt; currency: string; onOpen: (r: Receipt) => void }) {
  const top = byCategory([r])[0];
  return (
    <li>
      <button onClick={() => onOpen(r)} className="flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left hover:bg-zinc-800/40">
        {r.thumb ? (
          // eslint-disable-next-line @next/next/no-img-element -- data URL thumbnail
          <img src={r.thumb} alt="" className="size-10 rounded-xl object-cover object-top ring-1 ring-zinc-800" />
        ) : (
          <span className="grid size-10 place-items-center rounded-xl bg-zinc-800 text-lg">{top ? category(top.id).emoji : "🧾"}</span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{r.store}</span>
          <span className="block truncate text-xs text-zinc-500">
            {formatDate(r.date)} · {r.items.length} {r.items.length === 1 ? "item" : "items"}
          </span>
        </span>
        <span className="font-medium tabular-nums">{formatMoney(receiptTotal(r), r.currency || currency)}</span>
      </button>
    </li>
  );
}
