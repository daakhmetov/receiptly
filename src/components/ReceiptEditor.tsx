"use client";

import { useState } from "react";
import { CATEGORIES, category, type CategoryId } from "@/lib/categories";
import type { Item, Receipt } from "@/lib/types";
import { formatMoney, round2 } from "@/lib/money";
import { itemsTotal, reconcile } from "@/lib/receipt";
import { byCategory } from "@/lib/stats";
import { uid } from "@/lib/id";
import { ConfirmButton, Icon, icons, NumInput } from "./ui";

export function ReceiptEditor({
  initial,
  isNew,
  note,
  model,
  currency,
  onSave,
  onDelete,
  onClose,
}: {
  initial: Receipt;
  isNew: boolean;
  note?: string;
  model?: string;
  currency: string;
  onSave: (r: Receipt) => void;
  onDelete?: () => void;
  onClose: () => void;
}) {
  const [r, setR] = useState(initial);
  const [open, setOpen] = useState<string | null>(null);
  const [zoom, setZoom] = useState(false);
  const cur = r.currency || currency;
  const total = itemsTotal(r.items);
  const check = reconcile(r);
  const cats = byCategory([r]);

  const setItem = (id: string, patch: Partial<Item>) =>
    setR((x) => ({ ...x, items: x.items.map((i) => (i.id === id ? { ...i, ...patch, learned: patch.category ? false : i.learned } : i)) }));
  const removeItem = (id: string) => setR((x) => ({ ...x, items: x.items.filter((i) => i.id !== id) }));
  const addItem = (patch: Partial<Item> = {}) => {
    const item: Item = { id: uid(), name: "", nameEn: "New item", qty: 1, price: 0, category: "other", ...patch };
    setR((x) => ({ ...x, items: [...x.items, item] }));
    setOpen(item.id);
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-zinc-900 bg-zinc-950/90 px-2 pb-2 pt-[max(env(safe-area-inset-top),0.5rem)] backdrop-blur">
        <button onClick={onClose} className="rounded-full p-2 text-zinc-300 hover:bg-zinc-900" aria-label="Back">
          <Icon d={icons.chevronLeft} className="size-6" />
        </button>
        <h1 className="flex-1 truncate text-lg font-semibold">{isNew ? "Check & save" : r.store}</h1>
        {onDelete && (
          <ConfirmButton onConfirm={onDelete} confirmLabel="Delete?" className="rounded-full px-3 py-2 text-sm text-zinc-400 hover:bg-zinc-900">
            <Icon d={icons.trash} />
          </ConfirmButton>
        )}
      </header>

      <main className="flex-1 space-y-4 px-4 pb-32 pt-4">
        {note && <p className="rounded-2xl border border-sky-500/30 bg-sky-500/10 p-3 text-sm text-sky-200">{note}</p>}

        <section className="flex gap-3 rounded-3xl bg-zinc-900/70 p-3 ring-1 ring-zinc-800">
          {r.thumb ? (
            <button onClick={() => setZoom(true)} className="shrink-0 overflow-hidden rounded-xl ring-1 ring-zinc-700" aria-label="View photo">
              {/* eslint-disable-next-line @next/next/no-img-element -- data URL thumbnail */}
              <img src={r.thumb} alt="Receipt photo" className="h-28 w-20 object-cover object-top" />
            </button>
          ) : (
            <div className="grid h-28 w-20 shrink-0 place-items-center rounded-xl bg-zinc-800 text-zinc-600">
              <Icon d={icons.receipt} className="size-8" />
            </div>
          )}
          <div className="min-w-0 flex-1 space-y-2">
            <label className="block">
              <span className="text-[11px] uppercase tracking-wide text-zinc-500">Store</span>
              <input
                value={r.store}
                onChange={(e) => setR({ ...r, store: e.target.value })}
                className="w-full rounded-lg bg-transparent text-lg font-semibold outline-none focus:bg-zinc-800/60"
              />
            </label>
            <div className="flex items-end justify-between gap-2">
              <label className="block">
                <span className="text-[11px] uppercase tracking-wide text-zinc-500">Date</span>
                <input
                  type="date"
                  value={r.date}
                  onChange={(e) => e.target.value && setR({ ...r, date: e.target.value })}
                  className="block rounded-lg bg-transparent text-sm text-zinc-200 outline-none [color-scheme:dark]"
                />
              </label>
              <div className="text-right">
                <div className="text-[11px] uppercase tracking-wide text-zinc-500">Total</div>
                <div className="text-xl font-bold tabular-nums">{formatMoney(total, cur)}</div>
              </div>
            </div>
          </div>
        </section>

        {r.printedTotal != null &&
          (check.ok ? (
            <p className="flex items-center gap-2 px-1 text-sm text-emerald-300">
              <Icon d={icons.check} className="size-4" />
              Items add up to the printed total
            </p>
          ) : (
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-100">
              <p className="flex gap-2">
                <Icon d={icons.alert} className="mt-0.5 size-4 shrink-0 text-amber-300" />
                <span>
                  Items add up to <b>{formatMoney(total, cur)}</b>, but the receipt says <b>{formatMoney(r.printedTotal, cur)}</b>. A line may have been
                  misread, so give them a quick look.
                </span>
              </p>
              <button
                onClick={() => addItem({ nameEn: check.diff > 0 ? "Unmatched amount" : "Discount", name: "", price: check.diff })}
                className="mt-2 rounded-full bg-amber-400/20 px-3 py-1.5 text-xs font-medium text-amber-100"
              >
                Add the {formatMoney(Math.abs(check.diff), cur)} difference as a line
              </button>
            </div>
          ))}

        {cats.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {cats.map((c) => (
              <span key={c.id} className="rounded-full bg-zinc-900 px-2.5 py-1 text-xs text-zinc-300 ring-1 ring-zinc-800">
                {category(c.id).emoji} {category(c.id).label} <span className="tabular-nums text-zinc-500">{formatMoney(c.total, cur)}</span>
              </span>
            ))}
          </div>
        )}

        <section>
          <div className="mb-2 flex items-baseline justify-between px-1">
            <h2 className="text-sm font-medium text-zinc-400">{r.items.length} items</h2>
            <span className="text-xs text-zinc-600">Tap an item to fix it</span>
          </div>
          <ul className="divide-y divide-zinc-900 overflow-hidden rounded-3xl bg-zinc-900/50 ring-1 ring-zinc-800">
            {r.items.map((i, idx) => (
              <li key={i.id} className="animate-fade-up" style={{ animationDelay: isNew ? `${Math.min(idx, 15) * 35}ms` : undefined }}>
                <button onClick={() => setOpen(open === i.id ? null : i.id)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-zinc-800 text-lg" title={category(i.category).label}>
                    {category(i.category).emoji}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px]">{i.nameEn || i.name}</span>
                    <span className="flex items-center gap-1 truncate text-xs text-zinc-500">
                      {i.learned && <Icon d={icons.brain} className="size-3 shrink-0 text-violet-300" />}
                      {i.name && i.name !== i.nameEn ? i.name : category(i.category).label}
                      {i.qty !== 1 && <span className="shrink-0"> · {+i.qty.toFixed(3)}</span>}
                    </span>
                  </span>
                  <span className={`shrink-0 tabular-nums ${i.price < 0 ? "text-emerald-300" : ""}`}>{formatMoney(i.price, cur)}</span>
                </button>
                {open === i.id && (
                  <ItemEditor item={i} currency={cur} onChange={(p) => setItem(i.id, p)} onRemove={() => removeItem(i.id)} />
                )}
              </li>
            ))}
          </ul>
          <button onClick={() => addItem()} className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-2xl py-3 text-sm text-zinc-400 hover:bg-zinc-900">
            <Icon d={icons.plus} className="size-4" /> Add item
          </button>
        </section>

        {model && <p className="text-center text-xs text-zinc-600">Read on Groq by {model}</p>}
      </main>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-900 bg-zinc-950/90 px-4 pt-3 backdrop-blur pb-safe">
        <button
          onClick={() => onSave({ ...r, store: r.store.trim() || "Unknown store", items: r.items.map((i) => ({ ...i, price: round2(i.price) })) })}
          disabled={r.items.length === 0}
          className="mx-auto mb-2 block w-full max-w-md rounded-2xl bg-emerald-400 py-3.5 text-base font-semibold text-zinc-950 active:scale-[0.99] disabled:opacity-40"
        >
          {isNew ? "Save receipt" : "Save changes"} · {formatMoney(total, cur)}
        </button>
      </div>

      {zoom && r.thumb && (
        <button onClick={() => setZoom(false)} className="fixed inset-0 z-50 grid place-items-center bg-black/90 p-6" aria-label="Close photo">
          {/* eslint-disable-next-line @next/next/no-img-element -- data URL thumbnail */}
          <img src={r.thumb} alt="Receipt photo" className="max-h-full max-w-full rounded-xl" />
        </button>
      )}
    </div>
  );
}

function ItemEditor({
  item,
  currency,
  onChange,
  onRemove,
}: {
  item: Item;
  currency: string;
  onChange: (p: Partial<Item>) => void;
  onRemove: () => void;
}) {
  return (
    <div className="space-y-3 bg-zinc-950/60 px-3 pb-4 pt-1">
      <div className="grid grid-cols-[1fr_7rem] gap-2">
        <label className="block">
          <span className="text-[11px] text-zinc-500">Name</span>
          <input
            value={item.nameEn}
            onChange={(e) => onChange({ nameEn: e.target.value })}
            className="w-full rounded-xl bg-zinc-900 px-3 py-2 text-sm outline-none ring-1 ring-zinc-800 focus:ring-emerald-500"
          />
        </label>
        <label className="block">
          <span className="text-[11px] text-zinc-500">Price, {currency === "KZT" ? "₸" : currency}</span>
          <div className="rounded-xl bg-zinc-900 px-3 py-2 text-sm ring-1 ring-zinc-800 focus-within:ring-emerald-500">
            <NumInput value={item.price} onChange={(v) => onChange({ price: v ?? 0 })} ariaLabel="Price" className="!text-right" />
          </div>
        </label>
      </div>
      {item.name && <p className="text-xs text-zinc-500">On the receipt: {item.name}</p>}
      <div>
        <span className="text-[11px] text-zinc-500">Category {item.learned && "· set from your earlier correction"}</span>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => onChange({ category: c.id as CategoryId })}
              className={`rounded-full px-2.5 py-1 text-xs ring-1 ${
                item.category === c.id ? "bg-emerald-400 font-medium text-zinc-950 ring-emerald-400" : "bg-zinc-900 text-zinc-300 ring-zinc-800"
              }`}
            >
              {c.emoji} {c.label}
            </button>
          ))}
        </div>
      </div>
      <button onClick={onRemove} className="flex items-center gap-1.5 text-xs text-red-300/80 hover:text-red-300">
        <Icon d={icons.trash} className="size-3.5" /> Remove item
      </button>
    </div>
  );
}
