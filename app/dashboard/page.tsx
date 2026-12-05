"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { Activity, ArrowRight, Brain, CircleAlert, CircleCheck, Compass, Loader2, RotateCcw, Sparkles, Target, Trophy } from "lucide-react";
import { SiteHeader } from "@/components/site/header";
import { CardSpotlight, NumberTicker } from "@/components/aceternity/effects";
import { ConceptGraph, GraphLegend } from "@/components/learn/concept-graph";
import { PersonaAvatar } from "@/components/learn/persona-avatar";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { api, ApiError, LEARNER_KEY } from "@/lib/api";
import type { Dashboard } from "@/lib/types";
import { cn } from "@/lib/utils";

const LEVEL_STYLE: Record<string, string> = {
  demonstrated: "bg-emerald-400/15 text-emerald-200 border-emerald-400/30",
  understood: "bg-indigo-400/15 text-indigo-100 border-indigo-400/30",
  emerging: "bg-amber-300/10 text-amber-100 border-amber-300/30",
  not_introduced: "bg-rose-400/10 text-rose-100 border-rose-400/30",
};
const KIND_LABEL: Record<string, string> = { check: "Knowledge check", diagnostic: "Diagnostic", teach_back: "Teach-back", question: "Asked a question" };
const ago = (iso: string) => {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  return s < 60 ? "just now" : s < 3600 ? `${Math.floor(s / 60)}m ago` : s < 86400 ? `${Math.floor(s / 3600)}h ago` : `${Math.floor(s / 86400)}d ago`;
};

export default function DashboardPage() {
  const [d, setD] = useState<Dashboard | null>(null);
  const [state, setState] = useState<"loading" | "none" | "error" | "ok">("loading");
  const [err, setErr] = useState("");

  useEffect(() => {
    const id = localStorage.getItem(LEARNER_KEY);
    if (!id) { setState("none"); return; }
    api.dashboard(id).then(r => { setD(r); setState("ok"); })
      .catch(e => { if (e instanceof ApiError && e.status === 404) setState("none"); else { setErr((e as Error).message); setState("error"); } });
  }, []);

  return (
    <div className="relative min-h-dvh">
      <div className="pointer-events-none fixed inset-0 -z-10 bg-grid opacity-40 mask-radial" />
      <SiteHeader />
      {state === "loading" && <div className="flex min-h-[70vh] items-center justify-center"><Loader2 className="size-6 animate-spin text-muted-foreground" /></div>}
      {state === "none" && (
        <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
          <Compass className="size-10 text-indigo-300" />
          <h1 className="text-3xl font-semibold tracking-tight">No learning map yet</h1>
          <p className="text-muted-foreground">Tell the tutor what you know and what you want to learn, and your verified map will appear here.</p>
          <Button asChild className="rounded-full"><Link href="/learn">Build my path <ArrowRight /></Link></Button>
        </div>
      )}
      {state === "error" && (
        <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
          <CircleAlert className="size-8 text-rose-300" /><p className="text-muted-foreground">{err}</p>
          <Button variant="outline" onClick={() => location.reload()} className="rounded-full"><RotateCcw /> Retry</Button>
        </div>
      )}
      {state === "ok" && d && <DashboardBody d={d} />}
    </div>
  );
}

function DashboardBody({ d }: { d: Dashboard }) {
  const stats = [
    { n: d.counts.demonstrated, l: "Demonstrated", icon: Trophy, c: "text-emerald-300", g: "from-emerald-400/10" },
    { n: d.counts.understood, l: "Understood", icon: CircleCheck, c: "text-indigo-200", g: "from-indigo-400/10" },
    { n: d.counts.needs_revision, l: "Needs revision", icon: RotateCcw, c: "text-amber-200", g: "from-amber-300/10" },
    { n: d.counts.remaining, l: "Remaining prerequisites", icon: Target, c: "text-cyan-200", g: "from-cyan-400/10" },
  ];
  return (
    <main className="mx-auto max-w-7xl px-4 pb-20 pt-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="mb-2 text-sm font-medium uppercase tracking-[0.2em] text-indigo-300">Learning intelligence</p>
          <h1 className="text-balance text-4xl font-semibold tracking-tight sm:text-5xl">
            Your map to <span className="font-display font-normal italic text-gradient">{d.goal.name}</span>
          </h1>
          <p className="mt-2 text-muted-foreground">Real progress: what you've demonstrated, not time spent.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.02] px-4 py-2.5">
            <PersonaAvatar id={d.persona.id} size="sm" />
            <div className="text-sm"><div className="font-medium">{d.persona.name}</div><div className="text-xs capitalize text-muted-foreground">{d.depth} depth</div></div>
          </div>
          <Button asChild className="rounded-full"><Link href="/learn">Continue learning <ArrowRight /></Link></Button>
        </div>
      </div>

      <div className="mt-10 grid gap-4 lg:grid-cols-[320px_1fr]">
        <CardSpotlight className="flex flex-col items-center justify-center p-8">
          <ProgressRing value={d.progress} />
          <div className="mt-4 text-center">
            <div className="text-sm text-muted-foreground">{d.known_in_scope} of {d.total_in_scope} concepts in scope are secure</div>
            {d.counts.unverified_claims > 0 && <div className="mt-1 text-xs text-amber-200/80">{d.counts.unverified_claims} self-reported claim{d.counts.unverified_claims > 1 ? "s" : ""} still unverified</div>}
          </div>
        </CardSpotlight>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {stats.map((s, i) => (
            <motion.div key={s.l} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}>
              <CardSpotlight className={cn("h-full bg-gradient-to-b to-transparent p-5", s.g)}>
                <s.icon className={cn("size-5", s.c)} />
                <div className={cn("mt-6 text-4xl font-semibold tracking-tight", s.c)}><NumberTicker value={s.n} /></div>
                <div className="mt-1 text-sm text-muted-foreground">{s.l}</div>
              </CardSpotlight>
            </motion.div>
          ))}
          <CardSpotlight className="col-span-2 p-5 md:col-span-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <Sparkles className="mt-0.5 size-5 text-indigo-300" />
                <div>
                  <div className="text-xs uppercase tracking-wider text-muted-foreground">Suggested next</div>
                  <div className="text-lg font-semibold">{d.next ? d.next.name : "Path complete!"}</div>
                  {d.next && <p className="mt-0.5 max-w-2xl text-sm text-muted-foreground">{d.next.reason}</p>}
                </div>
              </div>
              {!!d.next_topics.length && (
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-muted-foreground">After your goal:</span>
                  {d.next_topics.map(t => <span key={t.id} className="rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5">{t.name}</span>)}
                </div>
              )}
            </div>
          </CardSpotlight>
        </div>
      </div>

      <CardSpotlight className="mt-4 p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-3.5">
          <div className="flex items-center gap-2 font-medium"><Brain className="size-4 text-indigo-300" /> Concept map</div>
          <GraphLegend />
        </div>
        <div className="h-[560px]"><ConceptGraph plan={d.plan} minimap onPick={() => { location.href = "/learn"; }} /></div>
      </CardSpotlight>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-3">
        <CardSpotlight className="p-5 lg:col-span-1">
          <div className="mb-4 flex items-center gap-2 font-medium"><CircleCheck className="size-4 text-emerald-300" /> Mastery</div>
          <ScrollArea className="max-h-80 pr-3 [&>[data-slot=scroll-area-viewport]]:max-h-80">
            <ul className="space-y-1.5">
              {d.mastery.map(m => (
                <li key={m.id} className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-white/[0.03]">
                  <span className="truncate">{m.name}</span>
                  <span className={cn("shrink-0 rounded-full border px-2 py-0.5 text-[11px] capitalize", m.verified ? LEVEL_STYLE[m.level] : "border-dashed border-white/15 text-muted-foreground")}>
                    {m.verified ? m.level.replace("_", " ") : "claimed"}
                  </span>
                </li>
              ))}
              {!d.mastery.length && <li className="text-sm text-muted-foreground">Answer a check to start building your mastery record.</li>}
            </ul>
          </ScrollArea>
        </CardSpotlight>
        <CardSpotlight className="p-5">
          <div className="mb-4 flex items-center gap-2 font-medium"><CircleAlert className="size-4 text-amber-300" /> Recent misconceptions</div>
          <ScrollArea className="max-h-80 pr-3 [&>[data-slot=scroll-area-viewport]]:max-h-80">
            <ul className="space-y-2.5">
              {d.misconceptions.map((m, i) => (
                <li key={i} className="rounded-xl border border-amber-300/15 bg-amber-300/[0.04] p-3">
                  <div className="flex justify-between text-xs text-muted-foreground"><span className="font-medium text-amber-200">{m.name}</span><span>{ago(m.at)}</span></div>
                  <p className="mt-1 text-sm text-zinc-300">{m.text}</p>
                </li>
              ))}
              {!d.misconceptions.length && <li className="text-sm text-muted-foreground">Nothing flagged yet. Missed checks and teach-back gaps appear here.</li>}
            </ul>
          </ScrollArea>
        </CardSpotlight>
        <CardSpotlight className="p-5">
          <div className="mb-4 flex items-center gap-2 font-medium"><Activity className="size-4 text-cyan-300" /> Activity</div>
          <ScrollArea className="max-h-80 pr-3 [&>[data-slot=scroll-area-viewport]]:max-h-80">
            <ol className="relative space-y-3 border-l border-white/[0.07] pl-4">
              {d.activity.map((a, i) => (
                <li key={i} className="relative">
                  <span className={cn("absolute -left-[21px] top-1.5 size-2 rounded-full", a.correct === false ? "bg-rose-400" : a.correct ? "bg-emerald-400" : "bg-indigo-400")} />
                  <div className="text-sm"><span className="text-muted-foreground">{KIND_LABEL[a.kind] ?? a.kind}</span> · {a.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {a.correct === true ? "correct" : a.correct === false ? "missed" : a.level ? a.level.replace("_", " ") : ""}{(a.correct !== undefined && a.correct !== null) || a.level ? " · " : ""}{ago(a.at)}
                  </div>
                </li>
              ))}
              {!d.activity.length && <li className="text-sm text-muted-foreground">No activity yet.</li>}
            </ol>
          </ScrollArea>
        </CardSpotlight>
      </div>
    </main>
  );
}

function ProgressRing({ value }: { value: number }) {
  const r = 70, c = 2 * Math.PI * r;
  return (
    <div className="relative size-44">
      <svg viewBox="0 0 160 160" className="size-full -rotate-90">
        <defs><linearGradient id="dash-ring" x1="0" x2="1"><stop offset="0" stopColor="#34d399" /><stop offset=".5" stopColor="#818cf8" /><stop offset="1" stopColor="#22d3ee" /></linearGradient></defs>
        <circle cx="80" cy="80" r={r} fill="none" stroke="rgba(255,255,255,.07)" strokeWidth="12" />
        <motion.circle cx="80" cy="80" r={r} fill="none" stroke="url(#dash-ring)" strokeWidth="12" strokeLinecap="round" strokeDasharray={c}
          initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - value) }} transition={{ duration: 1.4, ease: "easeOut" }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <div className="text-4xl font-semibold tracking-tight"><NumberTicker value={Math.round(value * 100)} suffix="%" /></div>
        <div className="text-xs text-muted-foreground">to your goal</div>
      </div>
    </div>
  );
}
