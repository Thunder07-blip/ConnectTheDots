"use client";
import { useCallback, useMemo, useState } from "react";
import LessonRenderer from "./LessonRenderer";
import { SELF_ATTENTION, TOOL_RESULTS } from "./sampleLesson";
import type { Lesson } from "./schema";

/** Preview route (/lesson). Shows the renderer on a full sample lesson and lets you break a visual on purpose. */
export default function LessonPreview() {
  const [broken, setBroken] = useState(false);
  const [issues, setIssues] = useState<string[]>([]);
  const lesson: Lesson = useMemo(() => broken
    ? { ...SELF_ATTENTION, blocks: SELF_ATTENTION.blocks.map(b => (b as any).t === "heatmap" ? { ...(b as any), matrix_ref: "tool:does_not_exist" } : (b as any).t === "flow" ? { ...(b as any), nodes: (b as any).nodes.slice(0, 2).concat({ id: "z", label: "x".repeat(60), kind: "op" }) } : b) }
    : SELF_ATTENTION, [broken]);
  const onIssues = useCallback((i: string[]) => setIssues(i), []);

  return (
    <main style={{ maxWidth: 800, margin: "0 auto", padding: "24px 16px 64px" }}>
      <h1 style={{ fontFamily: "var(--display)", margin: "0 0 4px" }}>{lesson.title}</h1>
      <p style={{ color: "var(--mute)", marginTop: 0 }}>Lesson visuals preview · persona: {lesson.persona} · {lesson.blocks.length} blocks</p>
      <button className="ghost" onClick={() => setBroken(b => !b)} style={{ marginBottom: 16 }}>
        {broken ? "Restore valid lesson" : "Simulate invalid visuals"}
      </button>
      {issues.length > 0 && (
        <div className="card" role="status"><div className="cardhead">Validator found {issues.length} issue(s)</div>
          <ul style={{ margin: 0, paddingLeft: 18 }}>{issues.map(i => <li key={i}><small>{i}</small></li>)}</ul></div>
      )}
      <LessonRenderer lesson={lesson} tools={TOOL_RESULTS} onIssues={onIssues} />
    </main>
  );
}
