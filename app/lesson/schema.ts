/**
 * Lesson block contract.
 *
 * Gemini returns a Lesson (JSON). It never returns code and never returns coordinates or computed numbers:
 *  - numbers arrive as `*_ref` ids that resolve against tool results (see tools.ts);
 *  - layout is computed here, not by the model;
 *  - colours are chosen by `kind`, never by hex value.
 * Every visual carries `alt` text so an invalid visual can degrade to a readable card (validate.ts).
 */

export type Kind = "token" | "vector" | "weight" | "op" | "loss" | "focus" | "known" | "neutral";
export type Depth = "intuition" | "architecture" | "math";

// ---- text blocks (same shape as app/data.ts Block, so existing replies stay valid) ----
export type TextBlock =
  | { t: "p"; text: string }
  | { t: "connect"; known: string[]; target: string; limit: string }
  | { t: "math"; title: string; lines: string[]; note?: string }
  | { t: "code"; title: string; code: string }
  | { t: "levels"; active: number }
  | { t: "check"; id: string; concept: string; q: string; options: string[]; correct: number; right: string; wrong: string }
  | { t: "path"; items: string[] }
  | { t: "profile"; rows: [string, string][] };

// ---- visual blocks ----
export type FlowNode = {
  id: string; label: string; kind: Kind;
  shape?: string; math?: string; hint?: string;
  text?: Partial<Record<Depth, string>>;
};
export type FlowEdge = { from: string; to: string; style?: "solid" | "dashed"; label?: string };

export type ChartSpec = {
  kind: "line" | "bar";
  xLabel?: string; yLabel?: string;
  series: { name: string; points: { x: number | string; y: number }[] }[];
};

export type IllustrationTemplate = "attention_spotlight" | "token_to_vector" | "qkv_library";

type VBase = { id: string; title?: string; alt: string };

export type VisualBlock =
  | (VBase & { t: "flow"; nodes: FlowNode[]; edges: FlowEdge[]; depths?: Depth[] })
  | (VBase & { t: "equation"; latex: string; steps: { caption: string; highlight: string[] }[] })
  | (VBase & { t: "heatmap"; tokens?: string[]; matrix?: number[][]; matrix_ref?: string; focus?: string })
  | (VBase & { t: "embedding_scatter"; points?: ScatterPoint[]; points_ref?: string; groups?: string[] })
  | (VBase & { t: "chart"; chart: Omit<ChartSpec, "series"> & { series?: ChartSpec["series"] }; series_ref?: string })
  | (VBase & { t: "vector_demo"; template: "vector_similarity"; props: { a: [number, number]; b: [number, number] } })
  | (VBase & { t: "pipeline"; steps: { title: string; text: string; items?: string[] }[] })
  | (VBase & { t: "illustration"; template: IllustrationTemplate; caption?: string });

export type ScatterPoint = { label: string; x: number; y: number; group: string };

/** Produced by the validator when a visual is invalid or cannot render. */
export type FallbackBlock = { t: "fallback"; id: string; title?: string; alt: string; reason: string };

export type LessonBlock = TextBlock | VisualBlock | FallbackBlock;

export type Lesson = {
  concept_id: string;
  title: string;
  persona?: string;
  blocks: unknown[]; // validated into LessonBlock[] by validateLesson
};

// ---- tool results (computed by code, never by the LLM) ----
export type ToolResult =
  | { kind: "matrix"; tokens: string[]; matrix: number[][]; note?: string }
  | { kind: "points"; points: ScatterPoint[]; note?: string }
  | { kind: "series"; series: ChartSpec["series"]; note?: string };
export type ToolResults = Record<string, ToolResult>;

export const VISUAL_TYPES = ["flow", "equation", "heatmap", "embedding_scatter", "chart", "vector_demo", "pipeline", "illustration"] as const;
export const LIMITS = {
  flowNodes: 8, labelChars: 28, tokens: 12, points: 60, steps: 6, equationChars: 600, series: 4, seriesPoints: 60,
} as const;
