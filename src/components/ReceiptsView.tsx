"use client";

import { useMemo, useState } from "react";
import type { Data, Receipt } from "@/lib/types";
import { monthKey, monthName } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { totalOf } from "@/lib/stats";
import { ReceiptRow } from "./Overview";
import { Icon, icons } from "./ui";

export function ReceiptsView({
  data,
  onOpen,
  onScan,
  onSettings,
}: {
  data: Data;
  onOpen: (r: Receipt) => void;
  onScan: () => void;
  onSettings: () => void;
}) {
  const [q, setQ] = useState("");
  const cur = data.settings.currency;

  const groups = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = data.receipts
      .filter(
        (r) =>
          !needle ||
          r.store.toLowerCase().includes(needle) ||
          r.items.some((i) => i.name.toLowerCase().includes(needle) || i.nameEn.toLowerCase().includes(needle)),
      )
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
    const map = new Map<string, Receipt[]>();
    for (const r of list) map.set(monthKey(r.date), [...(map.get(monthKey(r.date)) ?? []), r]);
    return [...map.entries()];
  }, [data.receipts, q]);

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Receipts</h1>
        <button onClick={onSettings} className="rounded-full p-2 text-zinc-400 hover:bg-zinc-900" aria-label="Settings">
          <Icon d={icons.settings} />
        </button>
      </header>
      <label className="flex items-center gap-2 rounded-2xl bg-zinc-900 px-3 py-2.5 ring-1 ring-zinc-800 focus-within:ring-emerald-500">
        <Icon d={icons.search} className="size-4 text-zinc-500" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search stores or items (молоко, milk…)"
          className="flex-1 bg-transparent text-sm outline-none placeholder:text-zinc-600"
        />
        {q && (
          <button onClick={() => setQ("")} aria-label="Clear search" className="text-zinc-500">
            <Icon d={icons.x} className="size-4" />
          </button>
        )}
      </label>

      {data.receipts.length === 0 ? (
        <div className="py-16 text-center text-zinc-500">
          <p>No receipts yet.</p>
          <button onClick={onScan} className="mt-3 rounded-full bg-emerald-400 px-5 py-2.5 font-semibold text-zinc-950">
            Scan your first receipt
          </button>
        </div>
      ) : groups.length === 0 ? (
        <p className="py-12 text-center text-sm text-zinc-500">Nothing matches “{q}”.</p>
      ) : (
        groups.map(([m, list]) => (
          <section key={m}>
            <div className="mb-1 flex items-baseline justify-between px-1">
              <h2 className="text-sm font-medium text-zinc-400">
                {monthName(m)} {m.slice(0, 4)}
              </h2>
              <span className="text-xs tabular-nums text-zinc-500">{formatMoney(totalOf(list), cur)}</span>
            </div>
            <ul className="rounded-3xl bg-zinc-900/50 p-1 ring-1 ring-zinc-800">
              {list.map((r) => (
                <ReceiptRow key={r.id} r={r} currency={cur} onOpen={onOpen} />
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
