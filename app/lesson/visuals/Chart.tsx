"use client";
import { useMemo, useState } from "react";
import type { VisualBlock } from "../schema";
import { CAT } from "../theme";

type B = Extract<VisualBlock, { t: "chart" }>;
const W = 520, H = 300, L = 52, R = 16, T = 16, BT = 44;

function ticks(min: number, max: number, n = 5): number[] {
  if (min === max) return [min];
  const raw = (max - min) / (n - 1), mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw)!;
  const out: number[] = [];
  for (let v = Math.floor(min / step) * step; v <= max + step * 0.5; v += step) out.push(+v.toFixed(10));
  return out;
}

/**
 * Constrained declarative chart (line or bar). It is the safe subset we let the model write: series of {x, y}.
 * Swappable for Vega-Lite later; the block contract (`chart.kind`, `series`) stays the same.
 */
export default function Chart({ b }: { b: B }) {
  const c = b.chart as { kind: "line" | "bar"; xLabel?: string; yLabel?: string; series: NonNullable<B["chart"]["series"]> }; // series resolved by validate.ts
  const [off, setOff] = useState<Set<number>>(new Set());
  const xs = useMemo(() => Array.from(new Set(c.series.flatMap(s => s.points.map(p => p.x)))), [c]);
  const numericX = c.kind === "line" && xs.every(x => typeof x === "number");
  const live = c.series.map((s, i) => ({ s, i })).filter(o => !off.has(o.i));
  const ys = live.flatMap(o => o.s.points.map(p => p.y)).concat(c.kind === "bar" ? [0] : []);
  const yt = ticks(Math.min(...ys), Math.max(...ys));
  const [y0, y1] = [yt[0], yt[yt.length - 1]];
  const [xmin, xmax] = numericX ? [Math.min(...(xs as number[])), Math.max(...(xs as number[]))] : [0, Math.max(xs.length - 1, 1)];
  const X = (x: number | string) => L + ((numericX ? (x as number) - xmin : xs.indexOf(x)) / (xmax - xmin || 1)) * (W - L - R);
  const Y = (y: number) => T + (1 - (y - y0) / (y1 - y0 || 1)) * (H - T - BT);
  const bw = Math.min(46, (W - L - R) / Math.max(xs.length, 1) / (live.length + 0.6));

  return (
    <figure className="lv-fig" aria-label={b.alt}>
      <svg viewBox={`0 0 ${W} ${H}`} className="lv-svg" role="img" aria-label={b.alt}>
        {yt.map(v => (
          <g key={v}><line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke="rgba(255,255,255,0.08)" /><text x={L - 8} y={Y(v) + 4} textAnchor="end" className="lv-tick">{v}</text></g>
        ))}
        {(numericX ? ticks(xmin, xmax, 6) : xs).map(x => (
          <text key={String(x)} x={X(x)} y={H - BT + 18} textAnchor="middle" className="lv-tick">{String(x)}</text>
        ))}
        {c.xLabel && <text x={(L + W - R) / 2} y={H - 6} textAnchor="middle" className="lv-axis">{c.xLabel}</text>}
        {c.yLabel && <text transform={`translate(12 ${(T + H - BT) / 2}) rotate(-90)`} textAnchor="middle" className="lv-axis">{c.yLabel}</text>}
        {live.map(({ s, i }, li) => c.kind === "line" ? (
          <g key={i}>
            <polyline fill="none" stroke={CAT[i % CAT.length]} strokeWidth={2.4} strokeLinejoin="round" points={s.points.map(p => `${X(p.x)},${Y(p.y)}`).join(" ")} />
            {s.points.map((p, k) => <circle key={k} cx={X(p.x)} cy={Y(p.y)} r={3.4} fill={CAT[i % CAT.length]}><title>{`${s.name}: ${p.x}, ${p.y}`}</title></circle>)}
          </g>
        ) : (
          <g key={i}>{s.points.map((p, k) => (
            <rect key={k} x={X(p.x) - (live.length * bw) / 2 + li * bw} y={Math.min(Y(p.y), Y(0))} width={bw - 3} height={Math.abs(Y(p.y) - Y(0))} rx={4} fill={CAT[i % CAT.length]}>
              <title>{`${s.name}: ${p.x}, ${p.y}`}</title>
            </rect>
          ))}</g>
        ))}
      </svg>
      <div className="lv-legend">
        {c.series.map((s, i) => (
          <button key={i} className={"lv-chip" + (off.has(i) ? " off" : "")} aria-pressed={!off.has(i)}
            onClick={() => setOff(o => { const n = new Set(o); n.has(i) ? n.delete(i) : n.add(i); return n; })}>
            <i style={{ background: CAT[i % CAT.length] }} />{s.name}
          </button>
        ))}
      </div>
    </figure>
  );
}
