/**
 * Deterministic "data tools". In production these run on the backend (NumPy / a small real model) and the
 * orchestrator attaches the results to the lesson as ToolResults. They live here so the renderer, the preview
 * page and the tests can run without a backend. The LLM only ever names a ref; it never supplies the numbers.
 *
 * NOTE: the attention tool uses a tiny hand-defined toy embedding table so the demo sentence is meaningful
 * ("it" leans towards "animal"). It is an illustration of the mechanism, not a trained model.
 */
import type { ScatterPoint, ToolResult } from "./schema";

const softmax = (row: number[]) => {
  const m = Math.max(...row);
  const e = row.map(v => Math.exp(v - m));
  const s = e.reduce((a, b) => a + b, 0);
  return e.map(v => v / s);
};

/** Toy 4-d embeddings. Axes: [living thing, place/object, function word, refers-back pronoun]. */
const TOY: Record<string, number[]> = {
  the: [0, 0, 1, 0], animal: [1, 0, 0, 0], "didn't": [0, 0, 1, 0], cross: [0.2, 0.3, 0, 0], road: [0, 1, 0, 0],
  because: [0, 0, 1, 0], it: [0.3, 0.35, 0, 1], was: [0, 0, 1, 0], tired: [0.7, 0, 0, 0],
};
const hashVec = (w: string): number[] => {
  let h = 2166136261;
  for (const c of w) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const r = () => ((h = Math.imul(h ^ (h >>> 15), 2246822519)) >>> 0) / 4294967295;
  return [r() * 0.3, r() * 0.3, r() * 0.3, r() * 0.3];
};
const vec = (w: string) => TOY[w.toLowerCase()] ?? hashVec(w);

/** Hand-set toy W_Q: a pronoun's query points at the "living thing" axis. W_K is the identity. */
const WQ = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [2.5, 0, 0, 0]];
const project = (x: number[], W: number[][]) => W[0].map((_, j) => x.reduce((s, xi, i) => s + xi * W[i][j], 0));

/** scaled dot-product attention weights: softmax(Q·Kᵀ / √d_k), Q = X·W_Q, K = X. Rows sum to 1. */
export function attentionTool(tokens: string[], scale = 1.6): ToolResult {
  const X = tokens.map(t => vec(t).map(v => v * scale));
  const Q = X.map(x => project(x, WQ));
  const dk = X[0].length;
  const matrix = Q.map(q => softmax(X.map(k => q.reduce((s, v, i) => s + v * k[i], 0) / Math.sqrt(dk))));
  return { kind: "matrix", tokens, matrix, note: "Toy 4-d embeddings; hand-set W_Q (a pronoun queries the 'living thing' axis), K = X" };
}

/** Largest softmax weight vs key dimension, with and without 1/√d_k scaling. Real computation on seeded random vectors. */
export function scalingTool(dims = [4, 16, 64, 256], keys = 8, trials = 40): ToolResult {
  let s = 12345;
  const rand = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const gauss = () => Math.sqrt(-2 * Math.log(rand() || 1e-12)) * Math.cos(2 * Math.PI * rand());
  const avgMax = (d: number, scaled: boolean) => {
    let tot = 0;
    for (let t = 0; t < trials; t++) {
      const q = Array.from({ length: d }, gauss);
      const logits = Array.from({ length: keys }, () => q.reduce((a, qi) => a + qi * gauss(), 0) / (scaled ? Math.sqrt(d) : 1));
      tot += Math.max(...softmax(logits));
    }
    return +(tot / trials).toFixed(3);
  };
  return {
    kind: "series", note: `Mean of the largest softmax weight over ${trials} trials, ${keys} random keys`,
    series: [
      { name: "unscaled", points: dims.map(d => ({ x: d, y: avgMax(d, false) })) },
      { name: "scaled by √d_k", points: dims.map(d => ({ x: d, y: avgMax(d, true) })) },
    ],
  };
}

/** Deterministic 2-D layout of labelled points: one cluster per group around a fixed centre. */
export function embeddingTool(groups: Record<string, string[]>): ToolResult {
  const names = Object.keys(groups);
  const points: ScatterPoint[] = [];
  names.forEach((g, gi) => {
    const a = (gi / names.length) * Math.PI * 2 + 0.6;
    const cx = Math.cos(a) * 3, cy = Math.sin(a) * 3;
    groups[g].forEach((label, i) => {
      const b = (i / groups[g].length) * Math.PI * 2;
      points.push({ label, group: g, x: cx + Math.cos(b) * 0.9, y: cy + Math.sin(b) * 0.9 });
    });
  });
  return { kind: "points", points, note: "Illustrative 2-D layout, not a trained embedding" };
}

export const cosine = (a: number[], b: number[]) => {
  const d = a.reduce((s, v, i) => s + v * b[i], 0);
  const n = Math.hypot(...a) * Math.hypot(...b);
  return n === 0 ? 0 : d / n;
};
