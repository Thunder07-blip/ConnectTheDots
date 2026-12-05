"use client";
import { useMemo, useState } from "react";
import type { VisualBlock } from "../schema";
import { CAT } from "../theme";

type B = Extract<VisualBlock, { t: "embedding_scatter" }>;
const W = 520, H = 340, P = 34;

/** 2-D embedding map. Coordinates come from a tool (points_ref). Hover a point to see its 3 nearest neighbours. */
export default function Scatter({ b }: { b: B }) {
  const pts = b.points!;
  const groups = b.groups?.length ? b.groups : Array.from(new Set(pts.map(p => p.group)));
  const [hot, setHot] = useState<number | null>(null);
  const { sx, sy } = useMemo(() => {
    const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    return {
      sx: (x: number) => P + ((x - x0) / (x1 - x0 || 1)) * (W - 2 * P),
      sy: (y: number) => H - P - ((y - y0) / (y1 - y0 || 1)) * (H - 2 * P),
    };
  }, [pts]);
  const near = useMemo(() => {
    if (hot === null) return new Set<number>();
    const d = pts.map((p, i) => ({ i, d: Math.hypot(p.x - pts[hot].x, p.y - pts[hot].y) })).sort((a, c) => a.d - c.d);
    return new Set(d.slice(1, 4).map(o => o.i));
  }, [hot, pts]);
  const color = (g: string) => CAT[Math.max(0, groups.indexOf(g)) % CAT.length];

  return (
    <figure className="lv-fig" aria-label={b.alt}>
      <svg viewBox={`0 0 ${W} ${H}`} className="lv-svg" role="img" aria-label={b.alt}>
        <rect x={1} y={1} width={W - 2} height={H - 2} rx={14} fill="rgba(255,255,255,0.02)" stroke="rgba(255,255,255,0.08)" />
        {hot !== null && [...near].map(i => <line key={i} x1={sx(pts[hot].x)} y1={sy(pts[hot].y)} x2={sx(pts[i].x)} y2={sy(pts[i].y)} stroke="#c7d2fe" strokeDasharray="3 3" opacity={0.5} />)}
        {pts.map((p, i) => {
          const dim = hot !== null && hot !== i && !near.has(i);
          return (
            <g key={i} opacity={dim ? 0.25 : 1} tabIndex={0} onMouseEnter={() => setHot(i)} onMouseLeave={() => setHot(null)} onFocus={() => setHot(i)} onBlur={() => setHot(null)}>
              <circle cx={sx(p.x)} cy={sy(p.y)} r={hot === i ? 9 : 7} fill={color(p.group)} stroke="#0b0b12" strokeWidth={2} />
              <text x={sx(p.x) + 11} y={sy(p.y) + 4} className="lv-tick">{p.label}</text>
            </g>
          );
        })}
      </svg>
      <div className="lv-legend">{groups.map(g => <span key={g}><i style={{ background: color(g), borderColor: color(g) }} />{g}</span>)}</div>
      <p className="lv-readout">{hot !== null ? <><b>{pts[hot].label}</b> is closest to {[...near].map(i => pts[i].label).join(", ")}</> : "Hover a word to see its nearest neighbours."}</p>
    </figure>
  );
}
