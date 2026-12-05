import type { Kind } from "./schema";

/** One colour always means one kind of thing (matches illustrations/ds). The LLM picks `kind`, never a hex. Tuned for dark. */
export const KIND: Record<Kind, { fill: string; stroke: string; ink: string; label: string }> = {
  token:   { fill: "rgba(99,102,241,0.16)",  stroke: "#818cf8", ink: "#e0e7ff", label: "Token" },
  vector:  { fill: "rgba(167,139,250,0.16)", stroke: "#a78bfa", ink: "#ede9fe", label: "Vector" },
  weight:  { fill: "rgba(251,191,36,0.14)",  stroke: "#fbbf24", ink: "#fef3c7", label: "Weight / attention" },
  op:      { fill: "rgba(52,211,153,0.14)",  stroke: "#34d399", ink: "#d1fae5", label: "Operation" },
  loss:    { fill: "rgba(251,113,133,0.14)", stroke: "#fb7185", ink: "#ffe4e6", label: "Output / loss" },
  focus:   { fill: "rgba(34,211,238,0.16)",  stroke: "#22d3ee", ink: "#cffafe", label: "Focus" },
  known:   { fill: "rgba(52,211,153,0.14)",  stroke: "#34d399", ink: "#d1fae5", label: "Known" },
  neutral: { fill: "rgba(148,163,184,0.10)", stroke: "#94a3b8", ink: "#e2e8f0", label: "Other" },
};

/** Categorical palette for chart series / embedding groups (colour-blind-safe order). */
export const CAT = ["#818cf8", "#fbbf24", "#34d399", "#a78bfa", "#fb7185", "#22d3ee"];
