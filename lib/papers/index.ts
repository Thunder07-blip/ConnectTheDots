import { PART1 } from "./part1";
import { PART2 } from "./part2";
import { PART3 } from "./part3";
import { PART4 } from "./part4";
import type { Paper } from "./types";
import { MATH as MATH_ } from "./math";

export * from "./types";
export { MATH, type MathStep } from "./math";

/** The 20 papers in chronological reading order. */
export const PAPERS: Paper[] = [...PART1, ...PART2, ...PART3, ...PART4]
  .map((p, i) => ({ p, i }))
  .sort((a, b) => a.p.year - b.p.year || a.i - b.i)
  .map(({ p }) => p);

export const paperBySlug = (slug: string) => PAPERS.find(p => p.slug === slug);
export const paperIndex = (slug: string) => PAPERS.findIndex(p => p.slug === slug);

const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
/** Minutes to read at ~220 words per minute. */
export function readingMinutes(p: Paper): number {
  const text = [p.tldr, ...p.hook, ...p.problem, ...p.idea, ...p.steps.map(s => s.title + " " + s.text), p.equation.caption,
    ...p.results, ...(MATH_[p.slug] ?? []).map(m => m.text), p.analogy.text, p.analogy.breaks, ...p.legacy, ...p.limits].join(" ");
  return Math.max(3, Math.round(words(text) / 220));
}
