"use client";
import { useRef, useState } from "react";
import type { VisualBlock } from "../schema";
import { cosine } from "../tools";
import { KIND } from "../theme";

type B = Extract<VisualBlock, { t: "vector_demo" }>;
const S = 300, R = 3.2, U = S / (2 * R); // square plane covering [-R, R]

/** Template `vector_similarity`: drag either arrow tip; dot product, cosine and angle update live. */
export default function VectorDemo({ b }: { b: B }) {
  const [a, setA] = useState<[number, number]>(b.props.a);
  const [c, setC] = useState<[number, number]>(b.props.b);
  const svg = useRef<SVGSVGElement>(null);
  const px = (v: number[]) => [S / 2 + v[0] * U, S / 2 - v[1] * U];
  const clamp = (v: number) => Math.max(-R, Math.min(R, v));

  const drag = (set: (v: [number, number]) => void) => (e: React.PointerEvent) => {
    const el = svg.current!; el.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      const r = el.getBoundingClientRect();
      set([clamp(((ev.clientX - r.left) / r.width) * 2 * R - R), clamp(R - ((ev.clientY - r.top) / r.height) * 2 * R)].map(v => Math.round(v * 20) / 20) as [number, number]);
    };
    const up = () => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); };
    el.addEventListener("pointermove", move); el.addEventListener("pointerup", up);
  };

  const cs = cosine(a, c), dot = a[0] * c[0] + a[1] * c[1], ang = (Math.acos(Math.max(-1, Math.min(1, cs))) * 180) / Math.PI;
  const [ax, ay] = px(a), [cx, cy] = px(c);
  return (
    <figure className="lv-fig lv-vec" aria-label={b.alt}>
      <svg ref={svg} viewBox={`0 0 ${S} ${S}`} className="lv-svg sq" role="img" aria-label={b.alt} style={{ touchAction: "none" }}>
        <rect width={S} height={S} rx={14} fill="rgba(255,255,255,0.02)" stroke="rgba(255,255,255,0.08)" />
        {[-3, -2, -1, 1, 2, 3].map(t => <g key={t}><line x1={S / 2 + t * U} x2={S / 2 + t * U} y1={0} y2={S} stroke="rgba(255,255,255,0.06)" /><line y1={S / 2 - t * U} y2={S / 2 - t * U} x1={0} x2={S} stroke="rgba(255,255,255,0.06)" /></g>)}
        <line x1={0} x2={S} y1={S / 2} y2={S / 2} stroke="rgba(255,255,255,0.25)" /><line y1={0} y2={S} x1={S / 2} x2={S / 2} stroke="rgba(255,255,255,0.25)" />
        <line x1={S / 2} y1={S / 2} x2={ax} y2={ay} stroke={KIND.vector.stroke} strokeWidth={3} strokeLinecap="round" />
        <line x1={S / 2} y1={S / 2} x2={cx} y2={cy} stroke={KIND.weight.stroke} strokeWidth={3} strokeLinecap="round" />
        <circle cx={ax} cy={ay} r={11} fill={KIND.vector.stroke} style={{ cursor: "grab" }} onPointerDown={drag(setA)} tabIndex={0} aria-label="Vector A handle" />
        <circle cx={cx} cy={cy} r={11} fill={KIND.weight.stroke} style={{ cursor: "grab" }} onPointerDown={drag(setC)} tabIndex={0} aria-label="Vector B handle" />
        <text x={ax + 14} y={ay - 8} className="lv-nlabel" fill={KIND.vector.ink}>A</text>
        <text x={cx + 14} y={cy - 8} className="lv-nlabel" fill={KIND.weight.ink}>B</text>
      </svg>
      <dl className="lv-stats">
        <div><dt>A · B</dt><dd>{dot.toFixed(2)}</dd></div>
        <div><dt>cosine</dt><dd>{cs.toFixed(2)}</dd></div>
        <div><dt>angle</dt><dd>{ang.toFixed(0)}°</dd></div>
      </dl>
      <p className="lv-readout">Drag A or B. Similar direction → cosine near 1. Perpendicular → 0. Opposite → −1.</p>
    </figure>
  );
}
