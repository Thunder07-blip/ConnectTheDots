"use client";
import { useMemo, useState } from "react";
import type { Depth, FlowEdge, FlowNode, VisualBlock } from "../schema";
import { KIND } from "../theme";

type B = Extract<VisualBlock, { t: "flow" }>;
const W = 176, GAPX = 28, GAPY = 54, PAD = 16;
const DEPTH_LABEL: Record<Depth, string> = { intuition: "Intuition", architecture: "Architecture", math: "Math" };

function wrap(s: string, max: number): string[] {
  const out: string[] = []; let line = "";
  for (const w of s.split(/\s+/)) {
    if ((line + " " + w).trim().length > max && line) { out.push(line); line = w; } else line = (line + " " + w).trim();
  }
  if (line) out.push(line);
  return out.slice(0, 3);
}

/** Layered top-to-bottom layout. The model supplies nodes and edges only; positions are computed here. */
function layout(nodes: FlowNode[], edges: FlowEdge[]) {
  const level = new Map<string, number>(nodes.map(n => [n.id, 0]));
  // longest-path layering, tolerant of cycles (bounded relaxation)
  for (let i = 0; i < nodes.length; i++) {
    let changed = false;
    for (const e of edges) {
      const next = (level.get(e.from) ?? 0) + 1;
      if (next > (level.get(e.to) ?? 0) && next < nodes.length) { level.set(e.to, next); changed = true; }
    }
    if (!changed) break;
  }
  const rows: FlowNode[][] = [];
  nodes.forEach(n => { const l = level.get(n.id) ?? 0; (rows[l] ??= []).push(n); });
  return rows.filter(Boolean);
}

export default function Flow({ b }: { b: B }) {
  const depths = (b.depths && b.depths.length ? b.depths : ["intuition", "architecture", "math"]) as Depth[];
  const [depth, setDepth] = useState<Depth>(depths[0]);
  const [hover, setHover] = useState<string | null>(null);

  const sub = (n: FlowNode): string[] => {
    const txt = n.text?.[depth] ?? (depth === "intuition" ? n.hint : depth === "architecture" ? n.shape : n.math) ?? "";
    return txt ? wrap(txt, 26) : [];
  };

  const g = useMemo(() => {
    const rows = layout(b.nodes, b.edges);
    const pos = new Map<string, { x: number; y: number; h: number }>();
    const heights = rows.map(r => Math.max(...r.map(n => 40 + sub(n).length * 14)));
    const maxCols = Math.max(...rows.map(r => r.length));
    const width = PAD * 2 + maxCols * W + (maxCols - 1) * GAPX;
    let y = PAD;
    rows.forEach((r, ri) => {
      const rowW = r.length * W + (r.length - 1) * GAPX;
      let x = (width - rowW) / 2;
      r.forEach(n => { pos.set(n.id, { x, y, h: heights[ri] }); x += W + GAPX; });
      y += heights[ri] + GAPY;
    });
    return { pos, width, height: y - GAPY + PAD };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [b.nodes, b.edges, depth]);

  const connected = (id: string) => hover === id || b.edges.some(e => (e.from === hover && e.to === id) || (e.to === hover && e.from === id));

  return (
    <figure className="lv-fig" aria-label={b.alt}>
      <div className="lv-toolbar" role="tablist" aria-label="Explanation depth">
        {depths.map(d => (
          <button key={d} role="tab" aria-selected={d === depth} className={"lv-tab" + (d === depth ? " on" : "")} onClick={() => setDepth(d)}>{DEPTH_LABEL[d]}</button>
        ))}
      </div>
      <svg viewBox={`0 0 ${g.width} ${g.height}`} className="lv-svg" role="img" aria-label={b.alt}>
        <defs>
          <marker id={`ah-${b.id}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 1 L9 5 L0 9z" fill="#7c82a6" />
          </marker>
        </defs>
        {b.edges.map((e, i) => {
          const a = g.pos.get(e.from)!, c = g.pos.get(e.to)!;
          const x1 = a.x + W / 2, y1 = a.y + a.h, x2 = c.x + W / 2, y2 = c.y;
          const my = (y1 + y2) / 2;
          const dim = hover && !(hover === e.from || hover === e.to);
          return (
            <g key={i} opacity={dim ? 0.2 : 1}>
              <path d={`M${x1} ${y1} C${x1} ${my} ${x2} ${my} ${x2} ${y2 - 2}`} fill="none" stroke="#6b7194" strokeWidth={1.6}
                strokeDasharray={e.style === "dashed" ? "5 4" : undefined} markerEnd={`url(#ah-${b.id})`} />
              {e.label && <text x={(x1 + x2) / 2 + 6} y={my - 2} className="lv-edge">{e.label}</text>}
            </g>
          );
        })}
        {b.nodes.map(n => {
          const p = g.pos.get(n.id)!, k = KIND[n.kind] ?? KIND.neutral, lines = sub(n);
          const dim = hover && !connected(n.id);
          return (
            <g key={n.id} transform={`translate(${p.x} ${p.y})`} opacity={dim ? 0.3 : 1} tabIndex={0}
              onMouseEnter={() => setHover(n.id)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(n.id)} onBlur={() => setHover(null)}>
              <rect width={W} height={p.h} rx={12} fill={k.fill} stroke={k.stroke} strokeWidth={1.6} />
              <text x={W / 2} y={22} textAnchor="middle" className="lv-nlabel" fill={k.ink}>{n.label}</text>
              {lines.map((l, i) => <text key={i} x={W / 2} y={40 + i * 14} textAnchor="middle" className={"lv-nsub" + (depth === "math" ? " mono" : "")} fill={k.ink}>{l}</text>)}
            </g>
          );
        })}
      </svg>
      <Legend kinds={Array.from(new Set(b.nodes.map(n => n.kind)))} />
    </figure>
  );
}

function Legend({ kinds }: { kinds: FlowNode["kind"][] }) {
  return (
    <div className="lv-legend">
      {kinds.map(k => <span key={k}><i style={{ background: KIND[k].fill, borderColor: KIND[k].stroke }} />{KIND[k].label}</span>)}
    </div>
  );
}
