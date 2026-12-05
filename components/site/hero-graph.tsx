"use client";
import { motion } from "motion/react";
import { useEffect, useState } from "react";

type N = { id: string; label: string; x: number; y: number; known?: boolean; target?: boolean };
const NODES: N[] = [
  { id: "vec", label: "Vectors", x: 70, y: 70, known: true },
  { id: "dot", label: "Dot product", x: 70, y: 200, known: true },
  { id: "emb", label: "Embeddings", x: 70, y: 330, known: true },
  { id: "sm", label: "Softmax", x: 250, y: 120 },
  { id: "qkv", label: "Query · Key · Value", x: 250, y: 270 },
  { id: "sdpa", label: "Scaled attention", x: 430, y: 160 },
  { id: "pe", label: "Positional enc.", x: 430, y: 330 },
  { id: "mha", label: "Multi-head", x: 590, y: 230 },
  { id: "tf", label: "Transformer", x: 740, y: 230, target: true },
];
const EDGES: [string, string][] = [
  ["vec", "dot"], ["dot", "sm"], ["dot", "qkv"], ["emb", "qkv"], ["sm", "sdpa"], ["qkv", "sdpa"],
  ["emb", "pe"], ["sdpa", "mha"], ["pe", "mha"], ["mha", "tf"],
];
const PATH = ["sm", "qkv", "sdpa", "pe", "mha", "tf"];
const pos = (id: string) => NODES.find(n => n.id === id)!;

export function HeroGraph() {
  const [lit, setLit] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setLit(l => (l + 1) % (PATH.length + 3)), 900);
    return () => clearInterval(t);
  }, []);
  const isLit = (id: string) => { const i = PATH.indexOf(id); return i >= 0 && i < lit; };

  return (
    <svg viewBox="0 0 820 400" className="h-auto w-full" role="img"
      aria-label="A concept graph: known concepts (vectors, dot product, embeddings) connect step by step to the Transformer.">
      <defs>
        <linearGradient id="hg-edge" x1="0" x2="1">
          <stop offset="0%" stopColor="#34d399" stopOpacity="0.8" />
          <stop offset="55%" stopColor="#818cf8" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.9" />
        </linearGradient>
        <radialGradient id="hg-glow"><stop offset="0%" stopColor="#818cf8" stopOpacity="0.55" /><stop offset="100%" stopColor="#818cf8" stopOpacity="0" /></radialGradient>
        <radialGradient id="hg-glow-t"><stop offset="0%" stopColor="#22d3ee" stopOpacity="0.6" /><stop offset="100%" stopColor="#22d3ee" stopOpacity="0" /></radialGradient>
      </defs>
      {EDGES.map(([a, b], i) => {
        const p = pos(a), q = pos(b);
        const mx = (p.x + q.x) / 2;
        const d = `M${p.x} ${p.y} C${mx} ${p.y} ${mx} ${q.y} ${q.x} ${q.y}`;
        const on = (pos(a).known || isLit(a)) && isLit(b);
        return (
          <g key={i}>
            <motion.path d={d} fill="none" stroke="rgba(255,255,255,0.09)" strokeWidth={1.5}
              initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.2, delay: 0.2 + i * 0.08 }} />
            <motion.path d={d} fill="none" stroke="url(#hg-edge)" strokeWidth={2.2} strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: on ? 1 : 0, opacity: on ? 1 : 0 }} transition={{ duration: 0.7, ease: "easeInOut" }} />
            {on && (
              <circle r={3} fill="#e0e7ff">
                <animateMotion dur="1.6s" repeatCount="indefinite" path={d} />
              </circle>
            )}
          </g>
        );
      })}
      {NODES.map((n, i) => {
        const on = n.known || isLit(n.id);
        const color = n.known ? "#34d399" : n.target ? "#22d3ee" : "#818cf8";
        return (
          <motion.g key={n.id} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.1 + i * 0.07 }} style={{ transformOrigin: `${n.x}px ${n.y}px` }}>
            {on && <circle cx={n.x} cy={n.y} r={n.target ? 46 : 30} fill={n.target ? "url(#hg-glow-t)" : "url(#hg-glow)"} />}
            <circle cx={n.x} cy={n.y} r={n.target ? 13 : 9} fill={on ? color : "#1c1d2b"} stroke={color} strokeWidth={on ? 2 : 1.3}
              strokeOpacity={on ? 1 : 0.5} style={{ transition: "fill .4s" }} />
            <text x={n.x} y={n.y + (n.target ? 34 : 27)} textAnchor="middle"
              className="fill-zinc-300 text-[12.5px] font-medium" style={{ fontFamily: "var(--font-geist-sans)" }} opacity={on ? 1 : 0.55}>
              {n.label}
            </text>
          </motion.g>
        );
      })}
      <g transform="translate(16 384)" className="text-[11px]" style={{ fontFamily: "var(--font-geist-sans)" }}>
        <circle r={5} fill="#34d399" /><text x={10} y={4} className="fill-zinc-400">verified known</text>
        <circle cx={120} r={5} fill="#818cf8" /><text x={130} y={4} className="fill-zinc-400">missing link (learned in order)</text>
        <circle cx={330} r={5} fill="#22d3ee" /><text x={340} y={4} className="fill-zinc-400">your goal</text>
      </g>
    </svg>
  );
}
