import type { Kind } from "./schema";

/** One colour always means one kind of thing (matches illustrations/ds design system). The LLM picks `kind`, never a hex. */
export const KIND: Record<Kind, { fill: string; stroke: string; ink: string; label: string }> = {
  token:   { fill: "#e3e8ff", stroke: "#3b4cca", ink: "#232f8a", label: "Token" },
  vector:  { fill: "#ece4fb", stroke: "#7a4fd1", ink: "#4a2a91", label: "Vector" },
  weight:  { fill: "#fdebc8", stroke: "#d98a0b", ink: "#7a4c00", label: "Weight / attention" },
  op:      { fill: "#c9f0df", stroke: "#1f9d6b", ink: "#0d5c3d", label: "Operation" },
  loss:    { fill: "#fbe0db", stroke: "#c4412f", ink: "#8f2a1c", label: "Output / loss" },
  focus:   { fill: "#d6f3f8", stroke: "#0e8aa0", ink: "#07586a", label: "Focus" },
  known:   { fill: "#c9f0df", stroke: "#1f9d6b", ink: "#0d5c3d", label: "Known" },
  neutral: { fill: "#eef1f8", stroke: "#8794ad", ink: "#3a4660", label: "Other" },
};

/** Categorical palette for chart series / embedding groups (colour-blind-safe order). */
export const CAT = ["#3b4cca", "#d98a0b", "#1f9d6b", "#7a4fd1", "#c4412f", "#0e8aa0"];
