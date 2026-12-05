/**
 * Validation and graceful degradation.
 * validateBlock never throws: an invalid visual becomes a FallbackBlock (its `alt` text still teaches),
 * `*_ref` fields are resolved against tool results, and unknown block types are downgraded, not rendered.
 * Server-side the same rules live in Pydantic; keep both in step with this file.
 */
import { LIMITS, VISUAL_TYPES, type FallbackBlock, type Lesson, type LessonBlock, type ToolResults, type VisualBlock } from "./schema";

const TEXT_TYPES = ["p", "connect", "math", "code", "levels", "check", "path", "profile"];
const isObj = (v: unknown): v is Record<string, any> => typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: unknown, max = 2000): v is string => typeof v === "string" && v.length > 0 && v.length <= max;
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isArr = (v: unknown, max: number): v is any[] => Array.isArray(v) && v.length > 0 && v.length <= max;

const fallback = (raw: any, reason: string): FallbackBlock => ({
  t: "fallback",
  id: isStr(raw?.id, 64) ? raw.id : "unknown",
  title: isStr(raw?.title, 120) ? raw.title : undefined,
  alt: isStr(raw?.alt, 600) ? raw.alt : "This visual could not be shown.",
  reason,
});

/** Returns an error string, or null if the visual is valid (after refs were resolved). */
function visualError(b: VisualBlock): string | null {
  switch (b.t) {
    case "flow": {
      if (!isArr(b.nodes, LIMITS.flowNodes)) return `flow needs 1 to ${LIMITS.flowNodes} nodes`;
      const ids = new Set<string>();
      for (const n of b.nodes) {
        if (!isStr(n?.id, 40) || !isStr(n.label, LIMITS.labelChars)) return `node label must be 1 to ${LIMITS.labelChars} chars`;
        if (ids.has(n.id)) return `duplicate node id ${n.id}`;
        ids.add(n.id);
      }
      if (!Array.isArray(b.edges) || b.edges.length > 20) return "flow edges invalid";
      for (const e of b.edges) if (!ids.has(e?.from) || !ids.has(e?.to) || e.from === e.to) return "edge references unknown node";
      return null;
    }
    case "equation": {
      if (!isStr(b.latex, LIMITS.equationChars)) return "latex missing or too long";
      if (/\\(?!htmlClass\b)(?:href|url|includegraphics|input|write|def|newcommand|html(?:Id|Style|Data))\b/.test(b.latex)) return "disallowed latex command";
      for (const m of b.latex.matchAll(/\\htmlClass\{([^}]*)\}/g)) if (!/^t-[a-z0-9-]{1,24}$/.test(m[1])) return "bad term class";
      if (!isArr(b.steps, LIMITS.steps)) return "equation needs steps";
      return b.steps.every(s => isStr(s?.caption, 200) && Array.isArray(s.highlight) && s.highlight.every((h: unknown) => typeof h === "string" && /^t-[a-z0-9-]{1,24}$/.test(h))) ? null : "bad equation step";
    }
    case "heatmap": {
      if (!b.matrix || !b.tokens) return "heatmap has no data (unresolved matrix_ref)";
      const n = b.tokens.length;
      if (n < 2 || n > LIMITS.tokens) return `heatmap needs 2 to ${LIMITS.tokens} tokens`;
      if (b.matrix.length !== n || b.matrix.some(r => !Array.isArray(r) || r.length !== n || !r.every(isNum))) return "matrix must be n x n and finite";
      return null;
    }
    case "embedding_scatter": {
      if (!b.points || !isArr(b.points, LIMITS.points)) return "scatter has no data (unresolved points_ref)";
      return b.points.every(p => isStr(p?.label, 40) && isStr(p.group, 40) && isNum(p.x) && isNum(p.y)) ? null : "bad point";
    }
    case "chart": {
      const c = b.chart;
      if (!c || (c.kind !== "line" && c.kind !== "bar") || !c.series || !isArr(c.series, LIMITS.series)) return "chart spec invalid (series missing or unresolved)";
      return c.series.every(s => isStr(s?.name, 40) && isArr(s.points, LIMITS.seriesPoints) && s.points.every(p => isNum(p?.y) && (isNum(p.x) || isStr(p.x, 30)))) ? null : "bad series";
    }
    case "vector_demo":
      return b.template === "vector_similarity" && b.props && [b.props.a, b.props.b].every(v => Array.isArray(v) && v.length === 2 && v.every(isNum)) ? null : "bad vector props";
    case "pipeline":
      if (!isArr(b.steps, LIMITS.steps)) return `pipeline needs 1 to ${LIMITS.steps} steps`;
      return b.steps.every(s => isStr(s?.title, 60) && isStr(s.text, 400) && (s.items === undefined || (Array.isArray(s.items) && s.items.length <= 10))) ? null : "bad pipeline step";
    case "illustration":
      return ["attention_spotlight", "token_to_vector", "qkv_library"].includes(b.template) ? null : "unknown illustration template";
  }
}

export function validateBlock(raw: unknown, tools: ToolResults = {}): LessonBlock {
  if (!isObj(raw) || typeof raw.t !== "string") return fallback(raw, "block has no type");
  if (raw.t === "fallback") return raw as FallbackBlock;
  if (TEXT_TYPES.includes(raw.t)) return raw as LessonBlock; // text blocks are plain data; React escapes them
  if (!(VISUAL_TYPES as readonly string[]).includes(raw.t)) return fallback(raw, `unknown block type "${raw.t}"`);
  if (!isStr(raw.id, 64) || !isStr(raw.alt, 600)) return fallback(raw, "visual needs id and alt text");

  const b = { ...raw } as any;
  if (b.t === "heatmap" && b.matrix_ref) {                       // numbers come from a tool, never the model
    const r = tools[b.matrix_ref];
    if (r?.kind !== "matrix") return fallback(raw, `unresolved matrix_ref "${b.matrix_ref}"`);
    b.tokens = r.tokens; b.matrix = r.matrix;
  }
  if (b.t === "embedding_scatter" && b.points_ref) {
    const r = tools[b.points_ref];
    if (r?.kind !== "points") return fallback(raw, `unresolved points_ref "${b.points_ref}"`);
    b.points = r.points;
  }
  if (b.t === "chart" && b.series_ref) {
    const r = tools[b.series_ref];
    if (r?.kind !== "series") return fallback(raw, `unresolved series_ref "${b.series_ref}"`);
    b.chart = { ...b.chart, series: r.series };
  }
  const err = visualError(b as VisualBlock);
  return err ? fallback(raw, err) : (b as VisualBlock);
}

export function validateLesson(lesson: Lesson, tools: ToolResults = {}) {
  const blocks = lesson.blocks.map(b => validateBlock(b, tools));
  const issues: string[] = blocks.flatMap(b => (b.t === "fallback" ? [`${b.id}: ${b.reason}`] : []));
  if (!blocks.some(b => b.t === "connect")) issues.push("lesson has no connect block (where the analogy stops)");
  if (!blocks.some(b => b.t === "check")) issues.push("lesson has no knowledge check");
  return { blocks, issues };
}
