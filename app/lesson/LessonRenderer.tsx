"use client";
import { Component, lazy, Suspense, useMemo, useState, type ComponentType, type ReactNode } from "react";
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

const Equation = lazy(() => import("./visuals/Equation")); // KaTeX is the heaviest piece: load it only when a lesson uses it

const LEVELS = ["Intuition", "Concept", "Mechanism", "Math", "Code", "Research"];

/** Registry: block `t` → component. Add a visual by adding a schema, a validator rule, a component and one line here. */
const VISUALS: { [K in VisualBlock["t"]]: ComponentType<{ b: Extract<VisualBlock, { t: K }> }> } = {
  flow: Flow, equation: Equation, heatmap: Heatmap, embedding_scatter: Scatter,
  chart: Chart, vector_demo: VectorDemo, pipeline: Pipeline, illustration: Illustration,
};

export function FallbackCard({ b }: { b: FallbackBlock }) {
  return (
    <div className="card lv-fallback" role="note">
      <div className="cardhead">{b.title ?? "Visual"} · shown as text</div>
      <p className="para" style={{ margin: 0 }}>{b.alt}</p>
      <small>{b.reason}</small>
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

function Check({ b, onAnswer }: { b: Extract<TextBlock, { t: "check" }>; onAnswer?: (concept: string, ok: boolean, id: string) => void }) {
  const [sel, setSel] = useState<number | null>(null);
  return (
    <div className="card check">
      <div className="cardhead">Knowledge check</div>
      <p className="q">{b.q}</p>
      {b.options.map((o, i) => (
        <button key={i} disabled={sel !== null} onClick={() => { setSel(i); onAnswer?.(b.concept, i === b.correct, b.id); }}
          className={"opt" + (sel !== null && i === b.correct ? " good" : "") + (sel === i && i !== b.correct ? " bad" : "")}>{o}</button>
      ))}
      {sel !== null && <p className={"fb " + (sel === b.correct ? "okfb" : "badfb")}>{sel === b.correct ? b.right : b.wrong}</p>}
    </div>
  );
}

function Text({ b, onAnswer }: { b: TextBlock; onAnswer?: (c: string, ok: boolean, id: string) => void }) {
  switch (b.t) {
    case "p": return <p className="para">{b.text}</p>;
    case "connect": return (
      <div className="card connect">
        <div className="bridge">
          <div className="chips">{b.known.map(k => <span key={k} className="node known">{k}</span>)}</div>
          <svg viewBox="0 0 80 24" className="arrow" aria-hidden><path d="M2 12h66m0 0-8-7m8 7-8 7" /></svg>
          <span className="node target">{b.target}</span>
        </div>
        <p className="limit"><b>Where the connection stops.</b> {b.limit}</p>
      </div>);
    case "math": return (<div className="card"><div className="cardhead">{b.title}</div><pre className="mathpre">{b.lines.join("\n")}</pre>{b.note && <p className="note">{b.note}</p>}</div>);
    case "code": return (<div className="card code"><div className="cardhead">{b.title}</div><pre>{b.code}</pre></div>);
    case "levels": return (<div className="levels" aria-label="Explanation depth">{LEVELS.map((l, n) => <span key={l} className={"lvl" + (n === b.active ? " on" : n < b.active ? " past" : "")}>{l}</span>)}</div>);
    case "check": return <Check b={b} onAnswer={onAnswer} />;
    case "path": return <ol className="card pathlist">{b.items.map(x => <li key={x}>{x}</li>)}</ol>;
    case "profile": return (<div className="card"><div className="cardhead">Verified, not self-reported</div>{b.rows.map(([n, s]) => <div key={n} className="prow"><span>{n}</span><span className={"pill " + s.toLowerCase().replace(" ", "")}>{s}</span></div>)}</div>);
  }
}

function Block({ b, onAnswer }: { b: LessonBlock; onAnswer?: (c: string, ok: boolean, id: string) => void }) {
  if (b.t === "fallback") return <FallbackCard b={b} />;
  const V = (VISUALS as Record<string, ComponentType<{ b: any }>>)[b.t];
  if (V) return (
    <section className="lv-block" aria-label={(b as VisualBlock).title ?? b.t}>
      {(b as VisualBlock).title && <div className="cardhead">{(b as VisualBlock).title}</div>}
      <Suspense fallback={<div className="lv-skel" aria-busy="true" />}><V b={b} /></Suspense>
    </section>
  );
  return <Text b={b as TextBlock} onAnswer={onAnswer} />;
}

/**
 * Renders a Lesson. Blocks are validated first (schema, refs → tool results, limits); invalid visuals degrade to
 * their alt text. Pass a growing `lesson.blocks` while streaming; each new block fades in.
 */
export default function LessonRenderer({ lesson, tools = {}, onAnswer, onIssues }: {
  lesson: Lesson; tools?: ToolResults;
  onAnswer?: (concept: string, ok: boolean, id: string) => void; onIssues?: (issues: string[]) => void;
}) {
  const { blocks, issues } = useMemo(() => validateLesson(lesson, tools), [lesson, tools]);
  useMemo(() => { onIssues?.(issues); }, [issues, onIssues]);
  return (
    <article className="lv-lesson" aria-label={lesson.title}>
      {blocks.map((b, i) => (
        <div key={(b as { id?: string }).id ?? i} className="lv-in">
          <Guard block={b}><Block b={b} onAnswer={onAnswer} /></Guard>
        </div>
      ))}
    </article>
  );
}
