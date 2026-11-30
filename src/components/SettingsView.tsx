"use client";

import { useEffect, useState } from "react";
import type { Data } from "@/lib/types";
import { EMPTY_DATA } from "@/lib/types";
import { category } from "@/lib/categories";
import { demoReceipts } from "@/lib/demo";
import { formatMoney } from "@/lib/money";
import { receiptTotal } from "@/lib/receipt";
import { ConfirmButton, Icon, icons, NumInput } from "./ui";

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvCell(v: string | number) {
  const s = String(v);
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function SettingsView({
  data,
  update,
  onToast,
  onDone,
}: {
  data: Data;
  update: (fn: (d: Data) => Data) => void;
  onToast: (t: string) => void;
  onDone: () => void;
}) {
  const [ai, setAi] = useState<boolean | null>(null);
  useEffect(() => {
    fetch("/api/scan")
      .then((r) => r.json())
      .then((j) => setAi(Boolean(j.ai)))
      .catch(() => setAi(false));
  }, []);

  const rules = Object.entries(data.rules);
  const hasDemo = data.receipts.some((r) => r.source === "demo");

  const exportCsv = () => {
    const rows = [["date", "store", "item", "item_original", "qty", "price", "currency", "category"]];
    for (const r of [...data.receipts].sort((a, b) => a.date.localeCompare(b.date)))
      for (const i of r.items) rows.push([r.date, r.store, i.nameEn, i.name, String(i.qty), String(i.price), r.currency, category(i.category).label]);
    // BOM so Excel opens Cyrillic correctly.
    download("receiptly-items.csv", "﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\n"), "text/csv;charset=utf-8");
  };

  return (
    <div className="space-y-5">
      <header className="flex items-center gap-2">
        <button onClick={onDone} className="-ml-2 rounded-full p-2 text-zinc-300 hover:bg-zinc-900" aria-label="Back">
          <Icon d={icons.chevronLeft} className="size-6" />
        </button>
        <h1 className="text-2xl font-bold">Settings</h1>
      </header>

      <section className="rounded-3xl bg-zinc-900/70 p-4 ring-1 ring-zinc-800">
        <label className="block">
          <span className="font-semibold">Monthly budget</span>
          <span className="block text-sm text-zinc-500">Shown as a line on the charts. 0 hides it.</span>
          <div className="mt-3 flex items-center gap-2 rounded-2xl bg-zinc-950 px-4 py-3 text-xl font-semibold ring-1 ring-zinc-800 focus-within:ring-emerald-500">
            <NumInput
              value={data.settings.budget}
              onChange={(v) => update((d) => ({ ...d, settings: { ...d.settings, budget: Math.max(0, Math.round(v ?? 0)) } }))}
              ariaLabel="Monthly budget"
              decimal={false}
              className="!text-left"
            />
            <span className="text-zinc-500">₸</span>
          </div>
        </label>
      </section>

      <section className="rounded-3xl bg-zinc-900/70 p-4 ring-1 ring-zinc-800">
        <h2 className="font-semibold">AI scanning</h2>
        <p className="mt-1 flex items-center gap-2 text-sm">
          <span className={`size-2 rounded-full ${ai ? "bg-emerald-400" : ai === false ? "bg-amber-400" : "bg-zinc-600"}`} />
          {ai == null ? "Checking…" : ai ? "Live: photos are read by a vision model on Groq" : "Demo mode: no GROQ_API_KEY on this server, sample receipts only"}
        </p>
        <p className="mt-2 text-xs text-zinc-500">
          Photos are downscaled in your browser and sent once to the AI. Nothing is stored on a server: receipts live only in this browser.
        </p>
      </section>

      <section className="rounded-3xl bg-zinc-900/70 p-4 ring-1 ring-zinc-800">
        <h2 className="flex items-center gap-2 font-semibold">
          <Icon d={icons.brain} className="size-4 text-violet-300" /> Learned categories
        </h2>
        <p className="mt-1 text-sm text-zinc-500">When you change an item&apos;s category, Receiptly remembers it for future scans.</p>
        {rules.length > 0 ? (
          <>
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {rules.map(([k, c]) => (
                <li key={k} className="rounded-full bg-zinc-800 px-2.5 py-1 text-xs text-zinc-300">
                  {k} → {category(c).emoji} {category(c).label}
                </li>
              ))}
            </ul>
            <button onClick={() => update((d) => ({ ...d, rules: {} }))} className="mt-3 text-sm text-zinc-400 underline underline-offset-4">
              Forget all
            </button>
          </>
        ) : (
          <p className="mt-2 text-sm text-zinc-600">Nothing learned yet.</p>
        )}
      </section>

      <section className="space-y-2 rounded-3xl bg-zinc-900/70 p-4 ring-1 ring-zinc-800">
        <h2 className="font-semibold">Your data</h2>
        <p className="text-sm text-zinc-500">
          {data.receipts.length} receipts ·{" "}
          {formatMoney(
            data.receipts.reduce((s, r) => s + receiptTotal(r), 0),
            data.settings.currency,
          )}{" "}
          total
        </p>
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button onClick={exportCsv} disabled={!data.receipts.length} className="flex items-center justify-center gap-1.5 rounded-2xl bg-zinc-800 py-2.5 text-sm font-medium disabled:opacity-40">
            <Icon d={icons.download} className="size-4" /> Export CSV
          </button>
          <button
            onClick={() => download("receiptly-backup.json", JSON.stringify(data), "application/json")}
            className="flex items-center justify-center gap-1.5 rounded-2xl bg-zinc-800 py-2.5 text-sm font-medium"
          >
            <Icon d={icons.download} className="size-4" /> Backup JSON
          </button>
        </div>
        {hasDemo ? (
          <button
            onClick={() => {
              update((d) => ({ ...d, receipts: d.receipts.filter((r) => r.source !== "demo") }));
              onToast("Demo data removed");
            }}
            className="w-full rounded-2xl bg-zinc-800 py-2.5 text-sm font-medium"
          >
            Remove demo data
          </button>
        ) : (
          <button
            onClick={() => {
              update((d) => ({ ...d, receipts: [...d.receipts, ...demoReceipts()] }));
              onToast("Demo data added");
              onDone();
            }}
            className="w-full rounded-2xl bg-zinc-800 py-2.5 text-sm font-medium"
          >
            Add 3 months of demo data
          </button>
        )}
        <ConfirmButton
          onConfirm={() => {
            update(() => EMPTY_DATA);
            onToast("All data deleted");
          }}
          confirmLabel="Tap again to delete everything"
          className="w-full rounded-2xl py-2.5 text-sm font-medium text-red-300 ring-1 ring-red-500/30"
        >
          Delete all data
        </ConfirmButton>
      </section>

      <p className="pb-4 text-center text-xs text-zinc-600">
        Receiptly · open source ·{" "}
        <a href="https://github.com/daakhmetov/receiptly" className="underline underline-offset-4">
          GitHub
        </a>
      </p>
    </div>
  );
}
