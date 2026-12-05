"use client";
import { CircleCheck, Play, RotateCcw, Target } from "lucide-react";
import { useLearn } from "@/lib/store";
import { cn } from "@/lib/utils";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { ScrollArea } from "@/components/ui/scroll-area";

function Ring({ value }: { value: number }) {
  const r = 26, c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 64 64" className="size-16 -rotate-90">
      <defs><linearGradient id="ring-g" x1="0" x2="1"><stop offset="0" stopColor="#34d399" /><stop offset="1" stopColor="#818cf8" /></linearGradient></defs>
      <circle cx="32" cy="32" r={r} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="6" />
      <circle cx="32" cy="32" r={r} fill="none" stroke="url(#ring-g)" strokeWidth="6" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - value)} style={{ transition: "stroke-dashoffset .8s cubic-bezier(.2,.7,.2,1)" }} />
    </svg>
  );
}

export function Roadmap({ onPicked }: { onPicked?: () => void }) {
  const { plan, goal, completed, lesson, lessonLoading, nextConcept, openLesson, reset } = useLearn();
  if (!plan) return null;
  const known = plan.summary.known, total = known + plan.summary.required_steps;
  const progress = total ? known / total : 1;
  const current = lessonLoading || lesson?.concept.id;
  const done = new Set(completed);

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-white/[0.06] p-4">
        <div className="flex items-center gap-3">
          <div className="relative"><Ring value={progress} />
            <span className="absolute inset-0 flex items-center justify-center text-sm font-semibold">{Math.round(progress * 100)}%</span></div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-muted-foreground"><Target className="size-3" /> Goal</div>
            <div className="truncate font-semibold">{goal?.name}</div>
            <div className="text-xs text-muted-foreground">{known} of {total} concepts secure</div>
          </div>
        </div>
      </div>
      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-5 p-3">
          {plan.stages.map(st => (
            <div key={st.index}>
              <div className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Stage {st.index}</div>
              <ul className="space-y-0.5">
                {st.steps.map(s => {
                  const isCur = s.concept_id === current, isDone = done.has(s.concept_id), isNext = nextConcept?.id === s.concept_id;
                  return (
                    <li key={s.concept_id}>
                      <HoverCard openDelay={350} closeDelay={80}>
                        <HoverCardTrigger asChild>
                          <button onClick={() => { void openLesson(s.concept_id); onPicked?.(); }}
                            className={cn("group flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-[13px] transition-colors",
                              isCur ? "bg-indigo-400/15 text-foreground" : "text-zinc-300 hover:bg-white/[0.04]")}>
                            <span className="flex size-5 shrink-0 items-center justify-center">
                              {isDone ? <CircleCheck className="size-4 text-emerald-400" />
                                : isCur ? <span className="relative flex size-2.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-indigo-400 opacity-70" /><span className="relative size-2.5 rounded-full bg-indigo-400" /></span>
                                : isNext ? <Play className="size-3.5 text-indigo-300" />
                                : s.action === "verify" ? <span className="size-2 rounded-full bg-amber-300" />
                                : s.action === "reinforce" ? <RotateCcw className="size-3.5 text-rose-300" />
                                : s.is_target ? <Target className="size-3.5 text-cyan-300" /> : <span className="size-1.5 rounded-full bg-white/25" />}
                            </span>
                            <span className={cn("min-w-0 flex-1 truncate", isDone && "text-muted-foreground")}>{s.name}</span>
                            <span className="w-5 shrink-0 text-right font-mono text-[10px] tabular-nums text-muted-foreground/60">{s.index}</span>
                          </button>
                        </HoverCardTrigger>
                        <HoverCardContent side="right" align="start" className="w-80 border-white/10 bg-popover/95 backdrop-blur-xl">
                          <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
                            <span className="capitalize">{s.action} · difficulty {s.difficulty}/5</span><span>{s.domain}</span>
                          </div>
                          <div className="font-semibold">{s.name}</div>
                          <p className="mt-1.5 text-sm text-muted-foreground">{s.definition}</p>
                          <div className="mt-3 rounded-lg border border-indigo-400/20 bg-indigo-400/[0.06] p-2.5 text-xs leading-relaxed text-indigo-100">
                            <b>Why it's in your path:</b> {s.reason}
                          </div>
                        </HoverCardContent>
                      </HoverCard>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          {plan.stages.length === 0 && <p className="px-2 text-sm text-muted-foreground">Every prerequisite is secure. 🎉</p>}
        </div>
      </ScrollArea>
      <div className="border-t border-white/[0.06] p-3">
        <button onClick={() => { if (confirm("Start over with a new profile? Your progress for this learner will be deleted.")) void reset(); }}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs text-muted-foreground transition-colors hover:bg-white/[0.04] hover:text-foreground">
          <RotateCcw className="size-3" /> Start over with a new profile
        </button>
      </div>
    </div>
  );
}
