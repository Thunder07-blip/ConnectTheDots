"use client";
import { Component, lazy, Suspense, useEffect, useMemo, useState, type ComponentType, type ReactNode } from "react";
import { highlight } from "sugar-high";
import { ArrowRight, Check, CircleAlert, Copy, Loader2, OctagonMinus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import "./lesson.css";
import type { FallbackBlock, Lesson, LessonBlock, TextBlock, ToolResults, VisualBlock } from "./schema";
import { validateLesson } from "./validate";
import Flow from "./visuals/Flow";
import Heatmap from "./visuals/Heatmap";
import Scatter from "./visuals/Scatter";
import Chart from "./visuals/Chart";
import VectorDemo from "./visuals/VectorDemo";
import Pipeline from "./visuals/Pipeline";
import Illustration from "./visuals/Illustration";
import katex from "katex";
import "katex/dist/katex.min.css";

const Equation = lazy(() => import("./visuals/Equation")); // KaTeX is the heaviest piece: load it only when a lesson uses it

export const LEVELS = ["Intuition", "Concept", "Mechanism", "Math", "Code", "Research"];

/** Registry: block `t` → component. Add a visual by adding a schema, a validator rule, a component and one line here. */
const VISUALS: { [K in VisualBlock["t"]]: ComponentType<{ b: Extract<VisualBlock, { t: K }> }> } = {
  flow: Flow, equation: Equation, heatmap: Heatmap, embedding_scatter: Scatter,
  chart: Chart, vector_demo: VectorDemo, pipeline: Pipeline, illustration: Illustration,
};

export type CheckBlock = Extract<TextBlock, { t: "check" }>;
export type GradeResult = { correct: boolean; correct_index: number; feedback?: string };
export type Grader = (choice: number) => Promise<GradeResult>;
type AnswerFn = (concept: string, ok: boolean, id: string, result?: GradeResult) => void;

export function FallbackCard({ b }: { b: FallbackBlock }) {
  return (
    <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-4" role="note">
      <div className="mb-1.5 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
        <CircleAlert className="size-3.5" /> {b.title ?? "Visual"} · shown as text
      </div>
      <p className="text-[15px] leading-7 text-zinc-300">{b.alt}</p>
      <small className="mt-2 block text-xs text-muted-foreground/70">{b.reason}</small>
    </div>
  );
}

/** One broken visual must never take down the lesson. */
class Guard extends Component<{ block: LessonBlock; children: ReactNode }, { err: string | null }> {
  state = { err: null as string | null };
  static getDerivedStateFromError(e: Error) { return { err: e.message }; }
  render() {
    if (!this.state.err) return this.props.children;
    const b = this.props.block as Partial<VisualBlock>;
    return <FallbackCard b={{ t: "fallback", id: b.id ?? "x", title: b.title, alt: b.alt ?? "This visual could not be shown.", reason: `render error: ${this.state.err}` }} />;
  }
}

function CardHead({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground", className)}>{children}</div>;
}

export function CheckCard({ b, onAnswer, grader }: { b: CheckBlock; onAnswer?: AnswerFn; grader?: Grader }) {
  const [sel, setSel] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<GradeResult | null>(null);
  const local = !grader && typeof b.correct === "number" && b.correct >= 0;
  const done = res !== null;
  const pick = async (i: number) => {
    if (sel !== null || busy) return;
    setSel(i);
    if (local) {
      const r = { correct: i === b.correct, correct_index: b.correct, feedback: i === b.correct ? b.right : b.wrong };
      setRes(r); onAnswer?.(b.concept, r.correct, b.id, r); return;
    }
    if (!grader) return;
    setBusy(true);
    try { const r = await grader(i); setRes(r); onAnswer?.(b.concept, r.correct, b.id, r); }
    catch { setSel(null); }
    finally { setBusy(false); }
  };
  return (
    <div className={cn("relative overflow-hidden rounded-2xl border p-5 transition-colors",
      done ? (res!.correct ? "border-emerald-400/30 bg-emerald-400/[0.04]" : "border-rose-400/30 bg-rose-400/[0.04]") : "border-indigo-400/25 bg-indigo-400/[0.04]")}>
      <CardHead className="text-indigo-300">Knowledge check</CardHead>
      <p className="mb-4 text-[15.5px] font-medium leading-relaxed text-foreground"><RichText text={b.q} /></p>
      <div className="grid gap-2">
        {b.options.map((o, i) => {
          const isRight = done && i === res!.correct_index;
          const isWrong = done && sel === i && i !== res!.correct_index;
          return (
            <button key={i} disabled={sel !== null} onClick={() => pick(i)}
              className={cn("group flex items-start gap-3 rounded-xl border px-4 py-3 text-left text-sm leading-relaxed transition-all",
                "border-white/10 bg-white/[0.02] hover:border-indigo-400/40 hover:bg-indigo-400/[0.06] disabled:cursor-default",
                isRight && "border-emerald-400/50 bg-emerald-400/10 text-emerald-50",
                isWrong && "border-rose-400/50 bg-rose-400/10 text-rose-50",
                sel !== null && !isRight && !isWrong && "opacity-60")}>
              <span className={cn("mt-px flex size-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold",
                isRight ? "border-emerald-400 bg-emerald-400 text-black" : isWrong ? "border-rose-400 bg-rose-400 text-black" : "border-white/20 text-muted-foreground")}>
                {isRight ? <Check className="size-3" /> : isWrong ? <X className="size-3" /> : busy && sel === i ? <Loader2 className="size-3 animate-spin" /> : String.fromCharCode(65 + i)}
              </span>
              <span><RichText text={o} /></span>
            </button>
          );
        })}
      </div>
      {done && (
        <p className={cn("lv-in mt-4 text-sm leading-relaxed", res!.correct ? "text-emerald-200" : "text-rose-200")}>
          <RichText text={res!.feedback || (res!.correct ? "Correct." : "Not quite.")} />
        </p>
      )}
    </div>
  );
}

function CodeCard({ title, code }: { title: string; code: string }) {
  const [copied, setCopied] = useState(false);
  const html = useMemo(() => highlight(code), [code]);
  return (
    <div className="dark-island overflow-hidden rounded-2xl border border-white/10 bg-[#0a0a12]">
      <div className="flex items-center gap-2 border-b border-white/[0.06] px-4 py-2.5">
        <span className="flex gap-1.5"><i className="size-2.5 rounded-full bg-rose-400/70" /><i className="size-2.5 rounded-full bg-amber-300/70" /><i className="size-2.5 rounded-full bg-emerald-400/70" /></span>
        <span className="ml-2 truncate font-mono text-xs text-muted-foreground">{title}</span>
        <button className="ml-auto rounded-md p-1 text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground" aria-label="Copy code"
          onClick={() => { navigator.clipboard?.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1400); }}>
          {copied ? <Check className="size-3.5 text-emerald-300" /> : <Copy className="size-3.5" />}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-6"><code dangerouslySetInnerHTML={{ __html: html }} /></pre>
    </div>
  );
}

/** One math-block line, typeset with KaTeX. Lines that are not valid LaTeX fall back to a serif rendering. */
function MathLine({ tex }: { tex: string }) {
  const html = useMemo(() => {
    const src = tex.trim().replace(/^\$+|\$+$/g, "");
    // KaTeX drops spaces, so plain-English lines (three words in a row outside \text{}) stay as prose.
    if (/[A-Za-z]{2,}\s+[A-Za-z]{2,}\s+[A-Za-z]{2,}/.test(src.replace(/\\(?:text|mathrm|operatorname)\{[^}]*\}/g, ""))) return null;
    try { return katex.renderToString(src, { throwOnError: true, displayMode: true, strict: "ignore" }); } catch { return null; }
  }, [tex]);
  if (html) return <span className="min-w-0 flex-1 overflow-x-auto text-[1.05rem] text-zinc-100 sm:text-[1.15rem] [&_.katex-display]:my-1 [&_.katex-display]:text-left" dangerouslySetInnerHTML={{ __html: html }} />;
  return <span className="min-w-0 flex-1 whitespace-pre-wrap text-[18px] leading-8 text-zinc-100" style={{ fontFamily: "KaTeX_Main, 'Times New Roman', serif" }}>{tex}</span>;
}

/** Renders inline $...$ / \\(...\\) maths with KaTeX and **bold**, in case a model slips LaTeX into prose. */
/** Wraps bare LaTeX tokens (\\cmd, x_i, x^2) in $...$ when the model forgot the delimiters. */
function autoMath(text: string): string {
  if (text.includes("$") || !/\\[a-zA-Z]+|[A-Za-z]_\{?[A-Za-z0-9]/.test(text)) return text;
  return text.replace(/\S*(?:\\[a-zA-Z]+|[A-Za-z0-9)}]_[{A-Za-z0-9]|[A-Za-z0-9)}]\^[{A-Za-z0-9])\S*/g, tok => {
    const m = /^(.*?)([.,;:!?)]*)$/.exec(tok)!;
    if (!m[1].includes("\\") && !/^[A-Za-z0-9]{1,2}[_^]\{?[A-Za-z0-9]{1,3}\}?$/.test(m[1])) return tok;
    return `$${m[1]}$${m[2]}`;
  });
}

function RichText({ text: raw }: { text: string }) {
  const text = autoMath(raw);
  const parts = text.split(/(\$\$[^$]+\$\$|\$[^$\n]+\$|\\\([^)]*?\\\)|\*\*[^*]+\*\*)/g);
  return <>{parts.map((part, i) => {
    if (!part) return null;
    const bold = /^\*\*(.+)\*\*$/s.exec(part);
    if (bold) return <b key={i} className="font-semibold text-foreground">{bold[1]}</b>;
    const math = /^\$\$(.+)\$\$$/s.exec(part) ?? /^\$(.+)\$$/s.exec(part) ?? /^\\\((.+)\\\)$/s.exec(part);
    if (!math) return part;
    const html = katex.renderToString(math[1], { throwOnError: false, output: "html" });
    return <span key={i} className="text-zinc-100" dangerouslySetInnerHTML={{ __html: html }} />;
  })}</>;
}

export function Text({ b, onAnswer, grader }: { b: TextBlock; onAnswer?: AnswerFn; grader?: Grader }) {
  switch (b.t) {
    case "p": {
      const m = /^((?:Step \d+[^.:]*|Build the intuition|Understand the mechanism|Watch out|Spot the trap|Properties and limits|Debug checklist|Consolidate|Why it is in your path|Goal|Simply put|In short)[.:])\s*(.*)$/s.exec(b.text);
      return (
        <p className="text-pretty text-[15.5px] leading-[1.8] text-zinc-300">
          {m ? <><span className="font-semibold text-foreground">{m[1]}</span> <RichText text={m[2]} /></> : <RichText text={b.text} />}
        </p>
      );
    }
    case "connect": return (
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-emerald-400/[0.06] via-transparent to-indigo-400/[0.08] p-5">
        <CardHead>Connection bridge</CardHead>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap gap-2">
            {b.known.map(k => <span key={k} className="rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-3 py-1.5 text-sm font-medium text-emerald-100">{k}</span>)}
          </div>
          <div className="relative h-px min-w-12 flex-1 overflow-hidden bg-gradient-to-r from-emerald-400/50 to-indigo-400/60">
            <span className="absolute inset-y-0 w-10 animate-[shimmer_1.8s_linear_infinite] bg-gradient-to-r from-transparent via-white to-transparent [background-size:200%_100%]" />
          </div>
          <ArrowRight className="-ml-2 size-4 text-indigo-300" />
          <span className="rounded-lg border border-indigo-400/40 bg-indigo-400/15 px-3 py-1.5 text-sm font-semibold text-indigo-50 shadow-[0_0_24px_-6px_rgba(129,140,248,.6)]">{b.target}</span>
        </div>
        <div className="mt-4 flex gap-3 rounded-xl border border-amber-300/20 bg-amber-300/[0.06] p-3.5 text-sm leading-relaxed text-amber-50/90">
          <OctagonMinus className="mt-0.5 size-4 shrink-0 text-amber-300" />
          <p><b className="text-amber-200">Where the connection stops.</b> <RichText text={b.limit} /></p>
        </div>
      </div>);
    case "math": return (
      <figure className="rounded-2xl border border-white/10 bg-gradient-to-b from-indigo-400/[0.05] to-transparent p-5 sm:p-6">
        <CardHead>{b.title}</CardHead>
        <div className="space-y-2.5 rounded-xl border border-white/[0.06] bg-black/20 px-5 py-4">
          {b.lines.map((l, i) => (
            <div key={i} className="lv-in flex items-baseline gap-4" style={{ animationDelay: `${i * 80}ms` }}>
              <MathLine tex={l} />
              {b.lines.length > 1 && <span className="shrink-0 font-mono text-[11px] text-muted-foreground/60">({i + 1})</span>}
            </div>
          ))}
        </div>
        {b.note && <figcaption className="mt-4 text-[14.5px] leading-relaxed text-muted-foreground"><span className="font-semibold text-zinc-300">Where </span><RichText text={b.note} /></figcaption>}
      </figure>);
    case "code": return <CodeCard title={b.title} code={b.code} />;
    case "levels": return (
      <div className="flex flex-wrap items-center gap-1.5" aria-label="Explanation depth">
        <span className="mr-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Depth</span>
        {LEVELS.map((l, n) => (
          <span key={l} className={cn("rounded-full border px-2.5 py-0.5 text-xs transition-colors",
            n === b.active ? "border-indigo-400/60 bg-indigo-400/20 font-medium text-indigo-50" : n < b.active ? "border-indigo-400/20 text-indigo-200/70" : "border-white/10 text-muted-foreground/70")}>{l}</span>
        ))}
      </div>);
    case "check": return <CheckCard b={b} onAnswer={onAnswer} grader={grader} />;
    case "path": return (
      <ol className="grid gap-1.5 rounded-2xl border border-white/10 bg-white/[0.02] p-4">
        {b.items.map((x, i) => (
          <li key={x + i} className="flex items-center gap-3 text-sm"><span className="flex size-6 items-center justify-center rounded-full bg-indigo-400/15 font-mono text-[11px] text-indigo-200">{i + 1}</span>{x}</li>
        ))}
      </ol>);
    case "profile": return (
      <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-5"><CardHead>Verified, not self-reported</CardHead>
        {b.rows.map(([n, s]) => <div key={n} className="flex items-center justify-between border-b border-white/5 py-2 text-sm last:border-0"><span>{n}</span><span className="rounded-full bg-white/5 px-2.5 py-0.5 text-xs">{s}</span></div>)}
      </div>);
  }
}

function BlockView({ b, onAnswer, graderFor }: { b: LessonBlock; onAnswer?: AnswerFn; graderFor?: (c: CheckBlock) => Grader | undefined }) {
  if (b.t === "fallback") return <FallbackCard b={b} />;
  const V = (VISUALS as Record<string, ComponentType<{ b: any }>>)[b.t];
  if (V) return (
    <section aria-label={(b as VisualBlock).title ?? b.t}>
      {(b as VisualBlock).title && <CardHead className="mb-2">{(b as VisualBlock).title}</CardHead>}
      <Suspense fallback={<div className="lv-skel" aria-busy="true" />}><V b={b} /></Suspense>
    </section>
  );
  return <Text b={b as TextBlock} onAnswer={onAnswer} grader={b.t === "check" ? graderFor?.(b as CheckBlock) : undefined} />;
}

/**
 * Renders a Lesson. Blocks are validated first (schema, refs → tool results, limits); invalid visuals degrade to
 * their alt text. Each block fades in with a short stagger.
 */
export default function LessonRenderer({ lesson, tools = {}, onAnswer, onIssues, graderFor, stagger = 70, className }: {
  lesson: Lesson; tools?: ToolResults; onAnswer?: AnswerFn; onIssues?: (issues: string[]) => void;
  graderFor?: (c: CheckBlock) => Grader | undefined; stagger?: number; className?: string;
}) {
  const { blocks, issues } = useMemo(() => validateLesson(lesson, tools), [lesson, tools]);
  useEffect(() => { onIssues?.(issues); }, [issues, onIssues]);
  return (
    <article className={cn("lv-lesson space-y-6", className)} aria-label={lesson.title}>
      {blocks.map((b, i) => (
        <div key={((b as { id?: string }).id ?? "") + i} className="lv-in" style={{ animationDelay: `${Math.min(i, 12) * stagger}ms` }}>
          <Guard block={b}><BlockView b={b} onAnswer={onAnswer} graderFor={graderFor} /></Guard>
        </div>
      ))}
    </article>
  );
}
