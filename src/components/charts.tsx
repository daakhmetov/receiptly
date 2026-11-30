"use client";

import { useState } from "react";
import { formatCompact, formatMoney } from "@/lib/money";
import { monthName } from "@/lib/dates";

// Dark-mode chart tokens (validated categorical slot 1 + neutral chrome).
const SERIES = "#338ced";
const PREV = "#8a8a8a";
const GRID = "#303030";
const AXIS = "#474747";
const INK2 = "#9c9c9c";

function niceMax(v: number) {
  if (v <= 0) return 1000;
  const mag = 10 ** Math.floor(Math.log10(v));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * mag * 4 >= v)! * mag;
  return step * 4;
}

/**
 * Running total for the month vs last month, with the budget as a reference line.
 * Plain SVG, no chart library. Hover/drag shows the value for a day.
 */
export function PaceChart({
  current,
  previous,
  budget,
  currency,
  month,
}: {
  current: (number | null)[];
  previous: (number | null)[];
  budget: number;
  currency: string;
  month: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 340;
  const H = 170;
  const pad = { l: 34, r: 12, t: 12, b: 22 };
  const days = Math.max(current.length, previous.length, 28);
  const vals = [...current, ...previous].filter((v): v is number => v != null);
  const max = niceMax(Math.max(budget, ...vals, 1));
  const x = (i: number) => pad.l + (i / (days - 1)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  const line = (arr: (number | null)[]) =>
    arr
      .map((v, i) => (v == null ? null : `${x(i).toFixed(1)},${y(v).toFixed(1)}`))
      .filter(Boolean)
      .map((p, i) => `${i ? "L" : "M"}${p}`)
      .join(" ");
  const lastIdx = current.reduce<number>((a, v, i) => (v != null ? i : a), -1);
  const curPath = line(current);
  const area = lastIdx >= 0 ? `${curPath} L${x(lastIdx)},${y(0)} L${x(0)},${y(0)} Z` : "";
  const ticks = [0, max / 2, max];
  const active = hover ?? lastIdx;
  const aCur = active >= 0 ? current[active] : null;
  const aPrev = active >= 0 ? previous[active] : null;

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-400">
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded" style={{ background: SERIES }} /> {monthName(month)}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-0 w-4 border-t-2 border-dashed" style={{ borderColor: PREV }} /> Last month
        </span>
        {budget > 0 && (
          <span className="flex items-center gap-1.5">
            <span className="h-0 w-4 border-t border-dashed border-amber-300/70" /> Budget
          </span>
        )}
      </div>
      <div className="relative">
        {active >= 0 && (
          <div className="pointer-events-none mb-1 flex justify-between text-xs tabular-nums">
            <span className="text-zinc-400">Day {active + 1}</span>
            <span>
              <span className="font-semibold text-zinc-100">{aCur != null ? formatMoney(aCur, currency) : "—"}</span>
              {aPrev != null && <span className="text-zinc-500"> · last month {formatMoney(aPrev, currency)}</span>}
            </span>
          </div>
        )}
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full touch-pan-y select-none"
          role="img"
          aria-label={`Running total of spending in ${monthName(month)} compared with last month`}
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const px = ((e.clientX - r.left) / r.width) * W;
            const i = Math.round(((px - pad.l) / (W - pad.l - pad.r)) * (days - 1));
            setHover(Math.max(0, Math.min(Math.max(lastIdx, previous.length - 1), i)));
          }}
          onPointerLeave={() => setHover(null)}
        >
          <defs>
            <linearGradient id="pace-fill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor={SERIES} stopOpacity="0.28" />
              <stop offset="1" stopColor={SERIES} stopOpacity="0" />
            </linearGradient>
          </defs>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke={t === 0 ? AXIS : GRID} strokeWidth="1" />
              <text x={pad.l - 6} y={y(t) + 3.5} textAnchor="end" fontSize="10" fill={INK2} className="tabular-nums">
                {formatCompact(t)}
              </text>
            </g>
          ))}
          {budget > 0 && budget <= max && (
            <line x1={pad.l} x2={W - pad.r} y1={y(budget)} y2={y(budget)} stroke="#fcd34d" strokeOpacity="0.7" strokeDasharray="4 4" />
          )}
          <path d={line(previous)} fill="none" stroke={PREV} strokeWidth="1.5" strokeDasharray="3 3" strokeLinejoin="round" />
          {area && <path d={area} fill="url(#pace-fill)" />}
          <path d={curPath} fill="none" stroke={SERIES} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
          {active >= 0 && (
            <line x1={x(active)} x2={x(active)} y1={pad.t} y2={y(0)} stroke="#a1a1aa" strokeOpacity="0.4" strokeWidth="1" />
          )}
          {aCur != null && <circle cx={x(active)} cy={y(aCur)} r="5" fill={SERIES} stroke="#0a0a0b" strokeWidth="2" />}
          {aPrev != null && <circle cx={x(active)} cy={y(aPrev)} r="4" fill="#0a0a0b" stroke={PREV} strokeWidth="2" />}
          {[1, 10, 20, days].map((d) => (
            <text key={d} x={x(d - 1)} y={H - 6} fontSize="10" fill={INK2} textAnchor={d === 1 ? "start" : d === days ? "end" : "middle"}>
              {d}
            </text>
          ))}
        </svg>
      </div>
    </div>
  );
}

/** Spending per month, last N months. The selected month is highlighted; tap a bar to open it. */
export function MonthBars({
  months,
  selected,
  budget,
  currency,
  onSelect,
}: {
  months: { month: string; total: number }[];
  selected: string;
  budget: number;
  currency: string;
  onSelect: (m: string) => void;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const W = 340;
  const H = 150;
  const pad = { l: 34, r: 8, t: 18, b: 22 };
  const max = niceMax(Math.max(budget, ...months.map((m) => m.total), 1));
  const bw = (W - pad.l - pad.r) / months.length;
  const y = (v: number) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  const shown = months.find((m) => m.month === (hover ?? selected));

  return (
    <div>
      <div className="mb-1 flex justify-between text-xs tabular-nums">
        <span className="text-zinc-400">{shown ? monthName(shown.month) : ""}</span>
        <span className="font-semibold">{shown ? formatMoney(shown.total, currency) : ""}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label="Spending per month">
        {[0, max / 2, max].map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke={t === 0 ? AXIS : GRID} />
            <text x={pad.l - 6} y={y(t) + 3.5} textAnchor="end" fontSize="10" fill={INK2}>
              {formatCompact(t)}
            </text>
          </g>
        ))}
        {budget > 0 && budget <= max && (
          <line x1={pad.l} x2={W - pad.r} y1={y(budget)} y2={y(budget)} stroke="#fcd34d" strokeOpacity="0.7" strokeDasharray="4 4" />
        )}
        {months.map((m, i) => {
          const h = Math.max(0, y(0) - y(m.total));
          const bx = pad.l + i * bw + bw * 0.2;
          const w = bw * 0.6;
          const isSel = m.month === selected;
          const r = Math.min(4, h);
          return (
            <g
              key={m.month}
              onPointerEnter={() => setHover(m.month)}
              onPointerLeave={() => setHover(null)}
              onClick={() => onSelect(m.month)}
              className="cursor-pointer"
            >
              <rect x={pad.l + i * bw} y={pad.t} width={bw} height={H - pad.t - pad.b} fill="transparent" />
              {h > 0 && (
                <path
                  d={`M${bx},${y(0)} V${y(m.total) + r} Q${bx},${y(m.total)} ${bx + r},${y(m.total)} H${bx + w - r} Q${bx + w},${y(m.total)} ${bx + w},${y(m.total) + r} V${y(0)} Z`}
                  fill={SERIES}
                  fillOpacity={isSel || hover === m.month ? 1 : 0.45}
                />
              )}
              <text x={bx + w / 2} y={H - 6} fontSize="10" textAnchor="middle" fill={isSel ? "#e4e4e7" : INK2} fontWeight={isSel ? 600 : 400}>
                {monthName(m.month, true)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
