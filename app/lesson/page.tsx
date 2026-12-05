"use client";
import { useCallback, useMemo, useState } from "react";
import { FlaskConical, ShieldCheck, TriangleRight } from "lucide-react";
import { SiteHeader } from "@/components/site/header";
import { TracingBeam } from "@/components/aceternity/effects";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import LessonRenderer from "./LessonRenderer";
import { SELF_ATTENTION, TOOL_RESULTS } from "./sampleLesson";
import type { Lesson } from "./schema";

/** Preview route (/lesson). Shows the renderer on a full sample lesson and lets you break visuals on purpose. */
export default function LessonPreview() {
  const [broken, setBroken] = useState(false);
  const [issues, setIssues] = useState<string[]>([]);
  const lesson: Lesson = useMemo(() => broken
    ? { ...SELF_ATTENTION, blocks: SELF_ATTENTION.blocks.map(b => (b as any).t === "heatmap" ? { ...(b as any), matrix_ref: "tool:does_not_exist" } : (b as any).t === "flow" ? { ...(b as any), nodes: (b as any).nodes.slice(0, 2).concat({ id: "z", label: "x".repeat(60), kind: "op" }) } : b) }
    : SELF_ATTENTION, [broken]);
  const onIssues = useCallback((i: string[]) => setIssues(i), []);

  return (
    <div className="min-h-dvh">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-6 pb-24 pt-12">
        <Badge variant="outline" className="mb-4 gap-1.5 rounded-full border-indigo-400/30 bg-indigo-400/10 text-indigo-200"><FlaskConical className="size-3.5" /> Renderer preview</Badge>
        <h1 className="text-4xl font-semibold tracking-tight">{lesson.title}</h1>
        <p className="mt-2 text-muted-foreground">The exact block contract job J4 returns: {lesson.blocks.length} blocks, persona {lesson.persona}. Every number on this page comes from a data tool, never from the model.</p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button variant={broken ? "default" : "outline"} onClick={() => setBroken(b => !b)} className="rounded-full">
            {broken ? <ShieldCheck /> : <TriangleRight />} {broken ? "Restore valid lesson" : "Simulate invalid visuals"}
          </Button>
          <span className="text-sm text-muted-foreground">Invalid visuals degrade to their alt text; the lesson never breaks.</span>
        </div>
        {issues.length > 0 && (
          <div className="mt-6 rounded-2xl border border-amber-300/25 bg-amber-300/[0.05] p-4" role="status">
            <div className="mb-2 text-sm font-medium text-amber-200">Validator found {issues.length} issue(s)</div>
            <ul className="list-disc space-y-1 pl-5 text-xs text-amber-100/80">{issues.map(i => <li key={i}>{i}</li>)}</ul>
          </div>
        )}
        <div className="mt-10 pl-0 md:pl-8">
          <TracingBeam><LessonRenderer lesson={lesson} tools={TOOL_RESULTS} onIssues={onIssues} /></TracingBeam>
        </div>
      </main>
    </div>
  );
}
