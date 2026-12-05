export type Category = "Foundations" | "Language" | "Vision" | "Generative" | "Reinforcement learning" | "Training";

export interface Paper {
  slug: string;
  /** What people call it ("The Transformer"). */
  nickname: string;
  title: string;
  authors: string;
  org: string;
  year: number;
  venue: string;
  url: string;
  category: Category;
  /** One-sentence summary shown on cards and at the top of the article. */
  tldr: string;
  /** Opening: why you should care. Paragraphs support **bold** and $inline maths$. */
  hook: string[];
  problem: string[];
  idea: string[];
  steps: { title: string; text: string }[];
  equation: { tex: string; caption: string };
  results: string[];
  numbers: { value: string; label: string }[];
  analogy: { text: string; breaks: string };
  legacy: string[];
  limits: string[];
  related: string[];
}

export const CATEGORY_STYLE: Record<Category, { chip: string; glow: string }> = {
  Foundations: { chip: "border-indigo-400/30 bg-indigo-400/10 text-indigo-200", glow: "rgba(129,140,248,0.18)" },
  Language: { chip: "border-cyan-400/30 bg-cyan-400/10 text-cyan-200", glow: "rgba(34,211,238,0.16)" },
  Vision: { chip: "border-emerald-400/30 bg-emerald-400/10 text-emerald-200", glow: "rgba(52,211,153,0.16)" },
  Generative: { chip: "border-fuchsia-400/30 bg-fuchsia-400/10 text-fuchsia-200", glow: "rgba(232,121,249,0.16)" },
  "Reinforcement learning": { chip: "border-amber-400/30 bg-amber-400/10 text-amber-200", glow: "rgba(251,191,36,0.16)" },
  Training: { chip: "border-rose-400/30 bg-rose-400/10 text-rose-200", glow: "rgba(251,113,133,0.16)" },
};
