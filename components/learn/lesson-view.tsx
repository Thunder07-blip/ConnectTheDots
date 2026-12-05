"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight, BookMarked, Bot, Check, ChevronDown, CircleAlert, Gauge, GitBranch, Layers, Loader2, MessageSquareQuote,
  PenLine, RefreshCw, Search, ShieldCheck, Sparkles, Trophy, Wand2, Wrench,
} from "lucide-react";
import LessonRenderer, { type CheckBlock } from "@/app/lesson/LessonRenderer";
import { api } from "@/lib/api";
import { useLearn } from "@/lib/store";
import type { Depth, Persona, TeachBackRes } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MovingBorderButton, TracingBeam } from "@/components/aceternity/effects";
import { PersonaAvatar } from "./persona-avatar";

const DEPTHS: Depth[] = ["intuition", "concept", "architecture", "mathematics", "implementation", "research"];
export const EXPLAIN_MODES = [
  { mode: "simpler", label: "Explain it more simply" },
  { mode: "analogy", label: "Give me an analogy" },
  { mode: "math", label: "Show me the maths" },
  { mode: "code", label: "Show me the code" },
  { mode: "deeper", label: "Go one level deeper" },
];

const LOAD_STEPS = [
  { icon: GitBranch, t: "Building the graph context (anchors, prerequisites, what comes next)" },
  { icon: Search, t: "Retrieving reference chunks for this concept" },
  { icon: Bot, t: "Writing the lesson in your tutor's voice (J4)" },
  { icon: ShieldCheck, t: "Validating blocks, concept ids and the connection limit" },
  { icon: Wrench, t: "Computing visual data with deterministic tools" },
];

function LessonLoading({ llm }: { llm: string }) {
  const [t, setT] = useState(0);
  useEffect(() => { const s = Date.now(); const i = setInterval(() => setT(Date.now() - s), 200); return () => clearInterval(i); }, []);
  const at = Math.min(LOAD_STEPS.length - 1, t < 600 ? 0 : t < 1200 ? 1 : t < (llm === "gemini" ? 14000 : 1600) ? 2 : t < 16000 ? 3 : 4);
  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
        <div className="mb-4 flex items-center justify-between text-sm">
          <span className="flex items-center gap-2 font-medium"><Loader2 className="size-4 animate-spin text-indigo-300" /> Preparing your lesson</span>
          <span className="font-mono text-xs text-muted-foreground">{(t / 1000).toFixed(1)}s</span>
        </div>
        <ol className="space-y-2">
          {LOAD_STEPS.map(({ icon: Icon, t: label }, i) => (
            <li key={label} className={cn("flex items-center gap-3 text-sm transition-opacity", i > at && "opacity-35")}>
              <span className={cn("flex size-6 items-center justify-center rounded-md border", i < at ? "border-emerald-400/30 bg-emerald-400/10" : i === at ? "border-indigo-400/40 bg-indigo-400/10" : "border-white/10")}>
                {i < at ? <Check className="size-3.5 text-emerald-300" /> : i === at ? <Icon className="size-3.5 animate-pulse text-indigo-200" /> : <Icon className="size-3.5" />}
              </span>
              {label}
            </li>
          ))}
        </ol>
        {llm === "gemini" && t > 4000 && <p className="mt-4 text-xs text-muted-foreground">Live lessons take 10 to 30 seconds. Your next lesson is pre-generated in the background, so it opens instantly.</p>}
      </div>
      {[0.9, 0.7, 1, 0.6].map((w, i) => <div key={i} className="h-4 animate-pulse rounded bg-white/[0.05]" style={{ width: `${w * 100}%` }} />)}
      <div className="h-48 animate-pulse rounded-2xl bg-white/[0.04]" />
    </div>
  );
}

function TeachBack({ conceptName }: { conceptName: string }) {
  const teachBack = useLearn(s => s.teachBack);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<TeachBackRes | null>(null);
  const [err, setErr] = useState("");
  const submit = async () => {
    setBusy(true); setErr("");
    try { setRes(await teachBack(answer)); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const color = { demonstrated: "text-emerald-300 border-emerald-400/40 bg-emerald-400/10", understood: "text-indigo-200 border-indigo-400/40 bg-indigo-400/10",
    emerging: "text-amber-200 border-amber-300/40 bg-amber-300/10", not_introduced: "text-rose-200 border-rose-400/40 bg-rose-400/10" };
  return (
    <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-violet-400/[0.06] to-transparent p-5">
      <div className="mb-1 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-violet-300"><MessageSquareQuote className="size-3.5" /> Teach it back</div>
      <p className="mb-3 text-[15px] text-zinc-300">Explain <b className="text-foreground">{conceptName}</b> in your own words. A grader checks your understanding (not your vocabulary) and updates your map.</p>
      <Textarea value={answer} onChange={e => setAnswer(e.target.value)} rows={3} maxLength={2000} placeholder="In my own words…"
        className="resize-none rounded-xl border-white/10 bg-black/20" disabled={busy} />
      <div className="mt-3 flex items-center justify-between gap-3">
        <span className="text-xs text-muted-foreground">{err && <span className="text-rose-300">{err}</span>}</span>
        <Button onClick={submit} disabled={busy || answer.trim().length < 8} className="rounded-full">
          {busy ? <Loader2 className="animate-spin" /> : <PenLine />} Grade my explanation
        </Button>
      </div>
      <AnimatePresence>
        {res && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4 space-y-3 rounded-xl border border-white/10 bg-black/20 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className={cn("rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize", color[res.level])}>{res.level.replace("_", " ")}</span>
              <span className="text-xs text-muted-foreground">confidence {Math.round(res.confidence * 100)}%</span>
            </div>
            {res.feedback && <p className="text-sm leading-relaxed text-zinc-200">{res.feedback}</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              {res.strengths.length > 0 && <div><div className="mb-1 text-xs font-medium text-emerald-300">What landed</div>
                <ul className="space-y-1 text-xs text-muted-foreground">{res.strengths.slice(0, 4).map(s => <li key={s}>• {s}</li>)}</ul></div>}
              {res.misconceptions.length > 0 && <div><div className="mb-1 text-xs font-medium text-amber-300">To tighten</div>
                <ul className="space-y-1 text-xs text-muted-foreground">{res.misconceptions.slice(0, 4).map(s => <li key={s}>• {s}</li>)}</ul></div>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function usePersonas() {
  const [list, setList] = useState<Persona[]>([]);
  useEffect(() => { api.personas().then(r => setList(r.personas)).catch(() => {}); }, []);
  return list;
}

export function LessonView({ onExplain }: { onExplain?: () => void }) {
  const { lesson, lessonLoading, lessonError, llm, persona, depth, checkPassed, nextConcept, offerSwitch,
    openLesson, gradeCheck, explain, switchPersona, setDepth } = useLearn();
  const personas = usePersonas();

  if (lessonLoading !== null) return <LessonLoading llm={llm} />;
  if (lessonError) return (
    <div className="flex flex-col items-center gap-4 rounded-2xl border border-rose-400/20 bg-rose-400/[0.04] p-10 text-center">
      <CircleAlert className="size-8 text-rose-300" />
      <div><div className="font-semibold">The lesson couldn't load</div><p className="mt-1 text-sm text-muted-foreground">{lessonError}</p></div>
      <Button onClick={() => openLesson(lesson?.concept.id)} className="rounded-full"><RefreshCw /> Try again</Button>
    </div>
  );
  if (!lesson) return (
    <div className="relative overflow-hidden rounded-3xl border border-emerald-400/20 bg-gradient-to-br from-emerald-400/[0.08] to-indigo-400/[0.06] p-10 text-center">
      <Trophy className="mx-auto size-10 text-amber-300" />
      <h2 className="mt-4 text-3xl font-semibold tracking-tight">Path complete</h2>
      <p className="mx-auto mt-2 max-w-md text-muted-foreground">Every prerequisite for your goal is verified. See your full map, or set a new goal.</p>
      <div className="mt-6 flex justify-center gap-3">
        <Button asChild className="rounded-full"><Link href="/dashboard">Open my dashboard</Link></Button>
      </div>
    </div>
  );

  const L = lesson.lesson;
  const passed = checkPassed[lesson.concept.id];
  const graderFor = (c: CheckBlock) => (choice: number) => gradeCheck(c.id, choice);

  return (
    <div>
      <header className="mb-8">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {lesson.concept.index != null && <Badge variant="outline" className="rounded-full border-white/10">Step {lesson.concept.index} of {lesson.concept.of}</Badge>}
          <span className="flex items-center gap-1"><Gauge className="size-3.5" />difficulty {lesson.concept.difficulty}/5</span>
          {L.source === "gemini" && <span className="flex items-center gap-1 text-emerald-300/80"><Sparkles className="size-3.5" />written live</span>}
          {L.source === "fake" && <span className="flex items-center gap-1"><Layers className="size-3.5" />offline generator</span>}
        </div>
        <motion.h1 key={lesson.concept.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
          className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">{L.title}</motion.h1>
        {lesson.concept.reason && <p className="mt-2 text-sm text-muted-foreground">{lesson.concept.reason}</p>}

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="rounded-full border-white/10 bg-white/[0.02] pl-1.5">
                <PersonaAvatar id={persona?.id} size="sm" className="size-5 rounded-full text-[8px]" />{persona?.name}<ChevronDown className="opacity-60" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-72">
              <DropdownMenuLabel>Switch tutor (same facts, different voice)</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {personas.map(p => (
                <DropdownMenuItem key={p.id} onClick={() => p.id !== persona?.id && switchPersona(p.id)} className="items-start gap-3 py-2">
                  <PersonaAvatar id={p.id} size="sm" />
                  <div className="min-w-0"><div className="flex items-center gap-1.5 font-medium">{p.name}{p.id === persona?.id && <Check className="size-3.5 text-emerald-300" />}</div>
                    <div className="line-clamp-2 text-xs text-muted-foreground">{p.tagline}</div></div>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="rounded-full border-white/10 bg-white/[0.02] capitalize"><Layers />{depth}<ChevronDown className="opacity-60" /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuLabel>Explanation depth</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {DEPTHS.map(d => <DropdownMenuItem key={d} onClick={() => d !== depth && setDepth(d)} className="capitalize">{d}{d === depth && <Check className="ml-auto size-3.5" />}</DropdownMenuItem>)}
            </DropdownMenuContent>
          </DropdownMenu>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="rounded-full border-white/10 bg-white/[0.02]"><Wand2 />Explain differently<ChevronDown className="opacity-60" /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              {EXPLAIN_MODES.map(m => <DropdownMenuItem key={m.mode} onClick={() => { void explain(m.mode, m.label); onExplain?.(); }}>{m.label}</DropdownMenuItem>)}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {L.notice && <div className="mb-6 rounded-xl border border-amber-300/20 bg-amber-300/[0.05] px-4 py-3 text-sm text-amber-100/90">{L.notice}</div>}
      {L.degraded && <div className="mb-6 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-muted-foreground">
        The tutor model couldn't produce a valid lesson, so this is the plain card from the graph. <button className="underline" onClick={() => openLesson(lesson.concept.id)}>Retry</button>
      </div>}

      <div className="md:pl-8">
        <TracingBeam>
          <LessonRenderer key={lesson.lesson_key + (persona?.id ?? "")} lesson={L} tools={L.tool_results} graderFor={graderFor} />
        </TracingBeam>
      </div>

      <AnimatePresence>
        {offerSwitch && !passed && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="mt-8 rounded-2xl border border-amber-300/25 bg-amber-300/[0.05] p-5">
            <div className="font-medium">Two misses in a row. Want it explained another way?</div>
            <p className="mt-1 text-sm text-muted-foreground">Same facts, different teacher. Your place in the path is kept.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {offerSwitch.map(p => (
                <Button key={p.id} variant="outline" size="sm" onClick={() => switchPersona(p.id)} className="rounded-full border-white/10 pl-1.5">
                  <PersonaAvatar id={p.id} size="sm" className="size-5 rounded-full text-[8px]" />{p.name}
                </Button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {passed && (
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
            className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-400/25 bg-gradient-to-r from-emerald-400/[0.08] to-indigo-400/[0.06] p-5">
            <div>
              <div className="flex items-center gap-2 font-semibold text-emerald-200"><Check className="size-4" /> {lesson.concept.name} verified</div>
              <p className="mt-0.5 text-sm text-muted-foreground">{nextConcept ? <>Up next: <b className="text-foreground">{nextConcept.name}</b></> : "That was the last step on your path."}</p>
            </div>
            {nextConcept ? (
              <MovingBorderButton onClick={() => openLesson(nextConcept.id)} className="px-5 py-2.5">Continue <ArrowRight className="size-4" /></MovingBorderButton>
            ) : <Button asChild className="rounded-full"><Link href="/dashboard">See my dashboard</Link></Button>}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-10"><TeachBack key={lesson.concept.id} conceptName={lesson.concept.name} /></div>

      {!!L.sources?.length && (
        <div className="mt-10 border-t border-white/[0.06] pt-5">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground"><BookMarked className="size-3.5" /> Grounded in</div>
          <ul className="flex flex-wrap gap-2">
            {L.sources.map(s => (
              <li key={s.source + s.date} className="rounded-lg border border-white/[0.07] bg-white/[0.02] px-2.5 py-1 text-xs text-muted-foreground">
                {s.source} <span className="opacity-60">({s.date})</span>{s.status === "evolving" && <span className="ml-1 text-amber-300">· evolving</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
