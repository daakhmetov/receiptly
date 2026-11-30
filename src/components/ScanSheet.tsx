"use client";

import { useEffect, useRef, useState } from "react";
import type { CategoryId } from "@/lib/categories";
import type { Receipt } from "@/lib/types";
import type { ScanResult } from "@/lib/scan";
import { SAMPLES, sampleScan, type Sample } from "@/lib/samples";
import { prepareReceiptImage } from "@/lib/image";
import { receiptFromScan } from "@/lib/receipt";
import { today } from "@/lib/dates";
import { Icon, icons, Sheet } from "./ui";

export type ScanOutcome = { receipt: Receipt; note?: string; model?: string };

/** "qwen/qwen3.8-27b · re-read once · 2 lines fixed by arithmetic" */
function describe(r: { model: string; passes?: number; fixed?: number }) {
  const parts = [r.model];
  if (r.passes && r.passes > 1) parts.push("re-read once to match the total");
  if (r.fixed) parts.push(`${r.fixed} ${r.fixed === 1 ? "line" : "lines"} fixed by arithmetic`);
  return parts.join(" · ");
}

const STEPS = ["Reading the receipt…", "Finding items and prices…", "Translating and sorting into categories…", "Checking the total…"];

type Stage = { kind: "pick" } | { kind: "reading"; preview: string } | { kind: "error"; preview?: string; message: string };

export function ScanSheet({
  open,
  onClose,
  onScanned,
  rules,
}: {
  open: boolean;
  onClose: () => void;
  onScanned: (o: ScanOutcome) => void;
  rules: Record<string, CategoryId>;
}) {
  const [stage, setStage] = useState<Stage>({ kind: "pick" });
  const [ai, setAi] = useState<boolean | null>(null);
  const [step, setStep] = useState(0);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const run = useRef(0);

  useEffect(() => {
    if (!open) return;
    setStage({ kind: "pick" });
    if (ai === null) {
      fetch("/api/scan")
        .then((r) => r.json())
        .then((j: { ai?: boolean }) => setAi(Boolean(j.ai)))
        .catch(() => setAi(false));
    }
  }, [open, ai]);

  useEffect(() => {
    if (stage.kind !== "reading") return;
    setStep(0);
    const t = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 1700);
    return () => clearInterval(t);
  }, [stage.kind]);

  const close = () => {
    run.current++;
    onClose();
  };

  async function callApi(upload: string): Promise<{ scan: ScanResult; model: string; passes?: number; fixed?: number }> {
    const res = await fetch("/api/scan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: upload }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error ?? `Scan failed (${res.status}).`);
    return json;
  }

  async function scanPhoto(file: File) {
    const id = ++run.current;
    try {
      const { upload, thumb } = await prepareReceiptImage(file);
      setStage({ kind: "reading", preview: thumb });
      const res = await callApi(upload);
      if (id !== run.current) return;
      onScanned({ receipt: receiptFromScan(res.scan, { rules, fallbackDate: today(), source: "scan", thumb }), model: describe(res) });
    } catch (e) {
      if (id !== run.current) return;
      setStage((s) => ({
        kind: "error",
        preview: s.kind === "reading" ? s.preview : undefined,
        message: e instanceof Error ? e.message : "Couldn't read that photo.",
      }));
    }
  }

  async function scanSample(s: Sample) {
    const id = ++run.current;
    setStage({ kind: "reading", preview: s.image });
    const started = Date.now();
    let thumb: string | undefined;
    let outcome: ScanOutcome;
    try {
      const blob = await fetch(s.image).then((r) => r.blob());
      const prepared = await prepareReceiptImage(blob);
      thumb = prepared.thumb;
      if (!ai) throw new Error("demo");
      const res = await callApi(prepared.upload);
      outcome = { receipt: receiptFromScan(res.scan, { rules, fallbackDate: today(), source: "sample", thumb }), model: describe(res) };
    } catch (e) {
      // No key on this deployment (or the free quota is busy): show the known-good reading.
      const reason = e instanceof Error && e.message !== "demo" ? ` (AI unavailable: ${e.message})` : "";
      outcome = {
        receipt: receiptFromScan(sampleScan(s), { rules, fallbackDate: today(), source: "sample", thumb }),
        note: `Demo mode: pre-scanned result for this sample${reason}. Add a free GROQ_API_KEY to scan your own photos.`,
      };
      // Let the scanning animation play for a moment so the demo feels like the real thing.
      await new Promise((r) => setTimeout(r, Math.max(0, 2600 - (Date.now() - started))));
    }
    if (id === run.current) onScanned(outcome);
  }

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (f) scanPhoto(f);
  };

  return (
    <Sheet open={open} onClose={close} title={stage.kind === "pick" ? "Scan a receipt" : stage.kind === "reading" ? "Reading receipt" : "Couldn't read it"}>
      <div className="overflow-y-auto px-5 pb-5">
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={onFile} />
        <input ref={galleryRef} type="file" accept="image/*" className="hidden" onChange={onFile} />

        {stage.kind === "pick" && (
          <>
            {ai === false && (
              <p className="mb-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
                Live AI scanning isn&apos;t switched on for this copy of the app (no <code className="font-mono text-xs">GROQ_API_KEY</code>).
                The sample receipts below still work.
              </p>
            )}
            <div className="grid grid-cols-2 gap-3">
              <button
                disabled={ai === false}
                onClick={() => cameraRef.current?.click()}
                className="flex flex-col items-center gap-2 rounded-2xl bg-emerald-400 px-3 py-5 font-semibold text-zinc-950 active:scale-[0.98] disabled:opacity-40"
              >
                <Icon d={icons.camera} className="size-7" />
                Take a photo
              </button>
              <button
                disabled={ai === false}
                onClick={() => galleryRef.current?.click()}
                className="flex flex-col items-center gap-2 rounded-2xl bg-zinc-900 px-3 py-5 font-semibold text-zinc-100 ring-1 ring-zinc-800 active:scale-[0.98] disabled:opacity-40"
              >
                <Icon d={icons.image} className="size-7" />
                From gallery
              </button>
            </div>
            <p className="mt-3 text-center text-xs text-zinc-500">Flat, well lit, whole receipt in frame. Russian, Kazakh and English all work.</p>

            <h3 className="mb-2 mt-6 text-sm font-medium text-zinc-400">No receipt handy? Try a sample</h3>
            <div className="grid grid-cols-3 gap-2">
              {SAMPLES.map((s) => (
                <button
                  key={s.id}
                  onClick={() => scanSample(s)}
                  className="group overflow-hidden rounded-2xl bg-zinc-900 text-left ring-1 ring-zinc-800 active:scale-[0.98]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- local sample images */}
                  <img src={s.image} alt={`Sample ${s.title.toLowerCase()} receipt`} className="h-28 w-full object-cover object-top opacity-90 group-hover:opacity-100" />
                  <div className="p-2">
                    <div className="text-sm font-medium">{s.title}</div>
                    <div className="line-clamp-2 text-[11px] leading-tight text-zinc-500">{s.subtitle}</div>
                  </div>
                </button>
              ))}
            </div>
          </>
        )}

        {stage.kind === "reading" && (
          <div className="flex flex-col items-center py-2">
            <div className="relative h-72 w-52 overflow-hidden rounded-2xl bg-zinc-900 ring-1 ring-zinc-800">
              {/* eslint-disable-next-line @next/next/no-img-element -- data URL preview */}
              <img src={stage.preview} alt="Receipt being scanned" className="size-full object-cover object-top" />
              <div className="absolute inset-0 bg-emerald-400/5" />
              <div className="animate-scanline absolute inset-x-0 h-0.5 bg-emerald-300 shadow-[0_0_16px_4px_rgba(52,211,153,0.6)]" />
            </div>
            <p key={step} className="animate-fade-up mt-4 flex items-center gap-2 text-sm text-zinc-300">
              <Icon d={icons.sparkle} className="size-4 text-emerald-400" />
              {STEPS[step]}
            </p>
            <p className="mt-1 text-xs text-zinc-600">Usually 3–8 seconds</p>
          </div>
        )}

        {stage.kind === "error" && (
          <div className="py-2">
            <p className="flex gap-2 rounded-2xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">
              <Icon d={icons.alert} className="mt-0.5 size-4 shrink-0" />
              {stage.message}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <button onClick={() => cameraRef.current?.click()} className="rounded-2xl bg-emerald-400 py-3 font-semibold text-zinc-950">
                Retake photo
              </button>
              <button onClick={() => setStage({ kind: "pick" })} className="rounded-2xl bg-zinc-900 py-3 font-semibold ring-1 ring-zinc-800">
                Back
              </button>
            </div>
          </div>
        )}
      </div>
    </Sheet>
  );
}
