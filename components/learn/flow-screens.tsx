"use client";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check, CircleCheck, CircleQuestionMark, Loader2, Route, ShieldCheck, Sparkles, X } from "lucide-react";
import { useLearn } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { BackgroundBeams, Meteors, MovingBorderButton, NumberTicker } from "@/components/aceternity/effects";
import { PersonaAvatar } from "./persona-avatar";

const BUILD_STEPS = [
  "Reading what you already know (J1 extract)",
  "Resolving each phrase against 190 concepts",
  "Planning the prerequisite path to your goal",
  "Choosing diagnostic questions (bank → J2)",
  "Saving your learner profile",
];

export function Starting() {
  const [i, setI] = useState(0);
  useEffect(() => { const t = setInterval(() => setI(x => Math.min(x + 1, BUILD_STEPS.length - 1)), 1100); return () => clearInterval(t); }, []);
  return (
    <div className="relative flex min-h-[calc(100dvh-3.5rem)] items-center justify-center overflow-hidden px-6">
      <BackgroundBeams className="opacity-60" />
      <Meteors number={12} />
      <div className="relative w-full max-w-md">
        <div className="mx-auto mb-8 flex size-16 items-center justify-center rounded-2xl border border-indigo-400/30 bg-indigo-400/10 glow-primary">
          <Route className="size-7 text-indigo-200" />
        </div>
        <h2 className="text-center text-3xl font-semibold tracking-tight">Connecting your dots…</h2>
        <p className="mt-2 text-center text-muted-foreground">The orchestrator is running pipeline P1.</p>
        <ol className="mt-8 space-y-2.5">
          {BUILD_STEPS.map((s, k) => (
            <motion.li key={s} initial={{ opacity: 0, x: -8 }} animate={{ opacity: k <= i ? 1 : 0.35, x: 0 }} transition={{ delay: k * 0.08 }}
              className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-2.5 text-sm">
              {k < i ? <Check className="size-4 text-emerald-300" /> : k === i ? <Loader2 className="size-4 animate-spin text-indigo-300" /> : <span className="size-4 rounded-full border border-white/15" />}
              {s}
            </motion.li>
          ))}
        </ol>
      </div>
    </div>
  );
}

export function Diagnostic() {
  const { diagnostic, diagIndex, answerDiag, nextDiag, startInfo, diagScore } = useLearn();
  const q = diagnostic[diagIndex];
  const [sel, setSel] = useState<number | null>(null);
  const [res, setRes] = useState<{ correct: boolean; correct_index: number; feedback?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setSel(null); setRes(null); }, [diagIndex]);
  if (!q) return null;
  const pick = async (i: number) => {
    if (sel !== null) return;
    setSel(i); setBusy(true);
    try { setRes(await answerDiag(q, i)); } catch { setSel(null); } finally { setBusy(false); }
  };
  return (
    <div className="relative mx-auto flex min-h-[calc(100dvh-3.5rem)] w-full max-w-2xl flex-col justify-center px-6 py-12">
      <div className="mb-8">
        <div className="mb-3 flex items-center gap-2 text-sm text-indigo-300"><ShieldCheck className="size-4" /> Verify what you know</div>
        <h2 className="text-3xl font-semibold tracking-tight">Quick check, not a test.</h2>
        <p className="mt-2 text-muted-foreground">You said you know these. A correct answer turns a claim into verified knowledge; a miss adds a short reinforcement to your path.</p>
        {diagIndex === 0 && !!startInfo?.needs_clarification.length && (
          <div className="mt-5 rounded-xl border border-amber-300/20 bg-amber-300/[0.05] p-3.5 text-sm text-amber-50/90">
            <CircleQuestionMark className="mr-1.5 inline size-4 text-amber-300" />
            I couldn't pin down {startInfo.needs_clarification.map(u => `“${u.phrase}”`).join(", ")}
            {startInfo.needs_clarification[0].candidates.length > 0 && <> (did you mean {startInfo.needs_clarification[0].candidates.map(c => c.name).join(", ")}?)</>}. I'll treat those as unknown for now.
          </div>
        )}
      </div>
      <div className="mb-4 flex items-center gap-2">
        {diagnostic.map((_, k) => <span key={k} className={cn("h-1 flex-1 rounded-full transition-colors", k < diagIndex ? "bg-indigo-400" : k === diagIndex ? "bg-indigo-400/60" : "bg-white/10")} />)}
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={q.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }} transition={{ duration: 0.3 }}
          className="glass rounded-3xl border border-white/10 p-6 sm:p-8">
          <div className="mb-4 flex items-center justify-between text-xs text-muted-foreground">
            <span className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1">{q.concept_name}</span>
            <span>Question {diagIndex + 1} of {diagnostic.length}</span>
          </div>
          <p className="text-lg font-medium leading-relaxed">{q.q}</p>
          <div className="mt-5 grid gap-2.5">
            {q.options.map((o, i) => {
              const right = res && i === res.correct_index, wrong = res && sel === i && i !== res.correct_index;
              return (
                <button key={i} onClick={() => pick(i)} disabled={sel !== null}
                  className={cn("flex items-start gap-3 rounded-2xl border px-4 py-3.5 text-left text-[15px] leading-relaxed transition-all",
                    "border-white/10 bg-white/[0.02] hover:border-indigo-400/40 hover:bg-indigo-400/[0.06] disabled:cursor-default",
                    right && "border-emerald-400/50 bg-emerald-400/10", wrong && "border-rose-400/50 bg-rose-400/10", sel !== null && !right && !wrong && "opacity-55")}>
                  <span className={cn("mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
                    right ? "border-emerald-400 bg-emerald-400 text-black" : wrong ? "border-rose-400 bg-rose-400 text-black" : "border-white/20 text-muted-foreground")}>
                    {right ? <Check className="size-3.5" /> : wrong ? <X className="size-3.5" /> : busy && sel === i ? <Loader2 className="size-3.5 animate-spin" /> : String.fromCharCode(65 + i)}
                  </span>
                  {o}
                </button>
              );
            })}
          </div>
          {res && (
            <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-6 flex flex-wrap items-center justify-between gap-4">
              <p className={cn("max-w-md text-sm", res.correct ? "text-emerald-200" : "text-rose-200")}>
                {res.correct ? <>Verified. <b>{q.concept_name}</b> is now an anchor for new lessons.</> : <>Added to your path as reinforcement. {res.feedback}</>}
              </p>
              <Button onClick={nextDiag} className="rounded-full">{diagIndex + 1 < diagnostic.length ? "Next question" : "See my path"} <ArrowRight /></Button>
            </motion.div>
          )}
        </motion.div>
      </AnimatePresence>
      <p className="mt-4 h-4 text-center text-xs text-muted-foreground">{diagScore.total > 0 && `${diagScore.right} of ${diagScore.total} verified so far`}</p>
    </div>
  );
}

export function Reveal() {
  const { plan, goal, persona, finishReveal } = useLearn();
  if (!plan) return <div className="flex min-h-[60vh] items-center justify-center"><Loader2 className="size-6 animate-spin text-muted-foreground" /></div>;
  const steps = plan.stages.flatMap(s => s.steps);
  const first = steps[0];
  const stats = [
    { n: plan.summary.known, l: "verified known", c: "text-emerald-300" },
    { n: plan.summary.required_steps, l: "concepts to learn", c: "text-indigo-200" },
    { n: plan.summary.verification_steps, l: "still to verify", c: "text-amber-200" },
    { n: plan.stages.length, l: "stages", c: "text-cyan-200" },
  ];
  return (
    <div className="relative mx-auto w-full max-w-6xl px-6 py-12 lg:py-16">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <div className="mb-3 flex items-center gap-2 text-sm text-emerald-300"><CircleCheck className="size-4" /> Your path is ready</div>
        <h2 className="max-w-3xl text-balance text-4xl font-semibold tracking-tight sm:text-5xl">
          From what you know to <span className="font-display font-normal italic text-gradient">{goal?.name}</span>.
        </h2>
      </motion.div>
      <div className="mt-10 grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map((s, i) => (
          <motion.div key={s.l} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.08 }}
            className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
            <div className={cn("text-4xl font-semibold tracking-tight", s.c)}><NumberTicker value={s.n} /></div>
            <div className="mt-1 text-sm text-muted-foreground">{s.l}</div>
          </motion.div>
        ))}
      </div>
      <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-3">
          {plan.stages.map((st, i) => (
            <motion.div key={st.index} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.25 + i * 0.06 }}
              className="rounded-2xl border border-white/[0.07] bg-white/[0.015] p-4">
              <div className="mb-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">{st.title}</div>
              <div className="flex flex-wrap gap-2">
                {st.steps.map(s => (
                  <span key={s.concept_id} className={cn("rounded-lg border px-2.5 py-1 text-[13px]",
                    s.is_target ? "border-cyan-400/40 bg-cyan-400/10 text-cyan-100" : s.action === "verify" ? "border-amber-300/30 bg-amber-300/[0.07] text-amber-100"
                      : s.action === "reinforce" ? "border-rose-300/30 bg-rose-300/[0.07] text-rose-100" : "border-white/10 bg-white/[0.03] text-zinc-200")}>
                    <span className="mr-1.5 font-mono text-[11px] text-muted-foreground">{s.index}</span>{s.name}
                  </span>
                ))}
              </div>
            </motion.div>
          ))}
          {steps.length === 0 && <p className="text-muted-foreground">You already know every prerequisite for this goal. Pick a harder one from the dashboard.</p>}
        </div>
        <div className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <div className="glass rounded-3xl border border-white/10 p-5">
            <div className="flex items-center gap-3"><PersonaAvatar id={persona?.id} size="lg" />
              <div><div className="text-xs text-muted-foreground">Your tutor</div><div className="text-lg font-semibold">{persona?.name}</div></div></div>
            <p className="mt-4 font-display text-lg italic leading-snug text-foreground/85">“{persona?.tagline}”</p>
            <p className="mt-2 text-sm text-muted-foreground">{persona?.style}</p>
          </div>
          {first && (
            <MovingBorderButton onClick={finishReveal} containerClassName="w-full" className="w-full py-3.5 text-[15px]">
              <Sparkles className="size-4" /> Start with {first.name} <ArrowRight className="size-4" />
            </MovingBorderButton>
          )}
          <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5"><i className="size-2 rounded-full bg-amber-300" />verify</span>
            <span className="flex items-center gap-1.5"><i className="size-2 rounded-full bg-rose-300" />reinforce</span>
            <span className="flex items-center gap-1.5"><i className="size-2 rounded-full bg-zinc-300" />learn</span>
            <span className="flex items-center gap-1.5"><i className="size-2 rounded-full bg-cyan-300" />goal</span>
          </div>
        </div>
      </div>
    </div>
  );
}
