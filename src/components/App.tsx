"use client";

import { useCallback, useEffect, useState } from "react";
import { useData } from "@/lib/useData";
import type { Receipt } from "@/lib/types";
import { monthKey, today } from "@/lib/dates";
import { learnRules } from "@/lib/receipt";
import { Overview } from "./Overview";
import { ReceiptsView } from "./ReceiptsView";
import { SettingsView } from "./SettingsView";
import { ScanSheet, type ScanOutcome } from "./ScanSheet";
import { ReceiptEditor } from "./ReceiptEditor";
import { Icon, icons } from "./ui";

type Tab = "overview" | "receipts" | "settings";

/** An open receipt: a fresh scan waiting to be saved, or an existing one being edited. */
type Editing = { receipt: Receipt; isNew: boolean; note?: string; model?: string };

export function App() {
  const { data, loaded, update } = useData();
  const [tab, setTab] = useState<Tab>("overview");
  const [month, setMonth] = useState(() => monthKey(today()));
  const [scanOpen, setScanOpen] = useState(false);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab, editing]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const onScanned = useCallback((o: ScanOutcome) => {
    setScanOpen(false);
    setEditing({ receipt: o.receipt, isNew: true, note: o.note, model: o.model });
  }, []);

  const save = (r: Receipt) => {
    const original = editing?.receipt;
    update((d) => {
      const exists = d.receipts.some((x) => x.id === r.id);
      const rules = original ? { ...d.rules, ...learnRules(original.items, r.items) } : d.rules;
      return {
        ...d,
        rules,
        receipts: exists ? d.receipts.map((x) => (x.id === r.id ? r : x)) : [r, ...d.receipts],
      };
    });
    if (editing?.isNew) {
      setMonth(monthKey(r.date));
      setTab("overview");
      setToast("Receipt saved");
    }
    setEditing(null);
  };

  const remove = (id: string) => {
    update((d) => ({ ...d, receipts: d.receipts.filter((r) => r.id !== id) }));
    setEditing(null);
    setToast("Receipt deleted");
  };

  if (editing) {
    return (
      <ReceiptEditor
        key={editing.receipt.id}
        initial={editing.receipt}
        isNew={editing.isNew}
        note={editing.note}
        model={editing.model}
        currency={data.settings.currency}
        onSave={save}
        onDelete={editing.isNew ? undefined : () => remove(editing.receipt.id)}
        onClose={() => setEditing(null)}
      />
    );
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <main className="flex-1 px-4 pb-32 pt-[max(env(safe-area-inset-top),1rem)]">
        {!loaded ? (
          <div className="mt-24 text-center text-zinc-600">Loading…</div>
        ) : tab === "overview" ? (
          <Overview
            data={data}
            month={month}
            setMonth={setMonth}
            onScan={() => setScanOpen(true)}
            onOpen={(r) => setEditing({ receipt: r, isNew: false })}
            onSettings={() => setTab("settings")}
            update={update}
          />
        ) : tab === "receipts" ? (
          <ReceiptsView data={data} onSettings={() => setTab("settings")} onOpen={(r) => setEditing({ receipt: r, isNew: false })} onScan={() => setScanOpen(true)} />
        ) : (
          <SettingsView data={data} update={update} onToast={setToast} onDone={() => setTab("overview")} />
        )}
      </main>

      {toast && (
        <div className="animate-fade-up fixed inset-x-0 bottom-28 z-50 flex justify-center px-4" role="status">
          <div className="flex items-center gap-2 rounded-full bg-zinc-100 px-4 py-2 text-sm font-medium text-zinc-900 shadow-lg">
            <Icon d={icons.check} className="size-4 text-emerald-600" />
            {toast}
          </div>
        </div>
      )}

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-800/80 bg-zinc-950/90 backdrop-blur pb-safe">
        <div className="mx-auto grid max-w-md grid-cols-[1fr_auto_1fr] items-end">
          <TabButton active={tab === "overview"} icon={icons.chart} label="Overview" onClick={() => setTab("overview")} />
          <button
            onClick={() => setScanOpen(true)}
            className="mx-6 -mt-6 mb-1 flex size-16 flex-col items-center justify-center rounded-full bg-emerald-400 text-zinc-950 shadow-lg shadow-emerald-500/20 ring-4 ring-zinc-950 active:scale-95"
            aria-label="Scan a receipt"
          >
            <Icon d={icons.camera} className="size-7" />
          </button>
          <TabButton active={tab === "receipts"} icon={icons.receipt} label="Receipts" onClick={() => setTab("receipts")} />
        </div>
      </nav>

      <ScanSheet open={scanOpen} onClose={() => setScanOpen(false)} onScanned={onScanned} rules={data.rules} />
    </div>
  );
}

function TabButton({ active, icon, label, onClick }: { active: boolean; icon: string; label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-center gap-1 pb-1 pt-2.5 text-[11px] font-medium ${active ? "text-emerald-400" : "text-zinc-500"}`}
      aria-current={active ? "page" : undefined}
    >
      <Icon d={icon} className="size-6" />
      {label}
    </button>
  );
}
