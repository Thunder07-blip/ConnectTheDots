"use client";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ArrowRight, Brain, Check, Code2, Eye, BookOpen, Hand, Search, Sparkles, Target, Wand2 } from "lucide-react";
import { api } from "@/lib/api";
import { useLearn } from "@/lib/store";
import type { ConceptLite, Depth, Level, Profile } from "@/lib/types";
import { previewPersona, personaStyle } from "@/lib/personas";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { CardSpotlight, MovingBorderButton } from "@/components/aceternity/effects";
import { PersonaAvatar } from "./persona-avatar";

const QUICK = ["Vectors", "Dot product", "Matrix multiplication", "Softmax", "Neural networks", "Gradient descent",
  "Backpropagation", "Embeddings", "Next-token prediction", "Probability basics", "Activation functions", "RNN"];
const FIELDS = ["Machine Learning", "Deep Learning", "Generative AI"];
const DEPTHS: { id: Depth; label: string; hint: string }[] = [
  { id: "intuition", label: "Intuition", hint: "Plain-English pictures first" },
  { id: "concept", label: "Concept", hint: "Clear definitions and why" },
  { id: "architecture", label: "Architecture", hint: "How the pieces fit" },
  { id: "mathematics", label: "Mathematics", hint: "Notation, shapes, derivations" },
  { id: "implementation", label: "Implementation", hint: "PyTorch and running code" },
  { id: "research", label: "Research", hint: "Papers and open questions" },
];
const LEVELS: Level[] = ["beginner", "intermediate", "advanced"];
const PERSONA_NAMES: Record<string, string> = { rahul_verma: "Rahul Verma", ananya_iyer: "Ananya Iyer", vikram_rao: "Prof. Vikram Rao", karthik_reddy: "Karthik Reddy" };
const PERSONA_TAG: Record<string, string> = {
  rahul_verma: "You already know more than you think. Let's connect it.", ananya_iyer: "If you can picture it, you can understand it.",
  vikram_rao: "Precision is kindness.", karthik_reddy: "Don't take my word for it. Run it.",
};
const STEPS = [{ t: "Your background", icon: Brain }, { t: "Your goal", icon: Target }, { t: "How you learn", icon: Wand2 }];

export function Onboarding() {
  const start = useLearn(s => s.start);
  const [step, setStep] = useState(0);
  const [background, setBackground] = useState("");
  const [field, setField] = useState("Deep Learning");
  const [goal, setGoal] = useState("transformer_architecture");
  const [profile, setProfile] = useState<Profile>({ preferred_depth: "intuition", math_level: "intermediate", programming_level: "intermediate", learning_preference: "visual" });
  const [catalogue, setCatalogue] = useState<{ concepts: ConceptLite[]; goals: ConceptLite[] } | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    let alive = true;
    const load = (n: number) => api.concepts().then(c => alive && setCatalogue(c))
      .catch(() => { if (alive && n < 4) setTimeout(() => load(n + 1), 1500 * (n + 1)); else if (alive) setCatalogue({ concepts: [], goals: [] }); });
    void load(0);
    return () => { alive = false; };
  }, []);
  const persona = previewPersona(profile);
  const goalName = catalogue?.concepts.find(c => c.id === goal)?.name ?? (goal.includes("_") ? "Transformer Architecture" : goal);
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || !catalogue) return [];
    return catalogue.concepts.filter(c => c.name.toLowerCase().includes(q) || c.id.includes(q.replace(/\s+/g, "_"))).slice(0, 8);
  }, [query, catalogue]);

  const addChip = (c: string) => setBackground(b => {
    if (b.toLowerCase().includes(c.toLowerCase())) return b;
    const t = b.trim();
    if (!t) return `I know ${c.toLowerCase()}`;
    return /^i know/i.test(t) ? `${t.replace(/[.\s]+$/, "")}, ${c.toLowerCase()}` : `${t} I also know ${c.toLowerCase()}.`;
  });
  const submit = () => start(background.trim(), goal, { ...profile, field_of_study: field });

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[260px_1fr] lg:py-16">
      {/* rail */}
      <aside className="hidden lg:block">
        <p className="mb-2 text-sm font-medium uppercase tracking-[0.2em] text-indigo-300">Onboarding</p>
        <h1 className="text-3xl font-semibold tracking-tight">Let's map <span className="font-display font-normal italic text-gradient">your</span> path.</h1>
        <ol className="mt-10 space-y-1">
          {STEPS.map(({ t, icon: Icon }, i) => (
            <li key={t}>
              <button onClick={() => i < step && setStep(i)} disabled={i > step}
                className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors",
                  i === step ? "bg-white/[0.06] text-foreground" : i < step ? "text-muted-foreground hover:text-foreground" : "text-muted-foreground/50")}>
                <span className={cn("flex size-7 items-center justify-center rounded-lg border",
                  i < step ? "border-emerald-400/40 bg-emerald-400/15 text-emerald-300" : i === step ? "border-indigo-400/50 bg-indigo-400/15 text-indigo-200" : "border-white/10")}>
                  {i < step ? <Check className="size-3.5" /> : <Icon className="size-3.5" />}
                </span>
                {t}
              </button>
            </li>
          ))}
        </ol>
        <CardSpotlight className="mt-10 p-4">
          <div className="flex items-center gap-3">
            <PersonaAvatar id={persona} />
            <div className="min-w-0">
              <div className="text-xs text-muted-foreground">Your tutor</div>
              <div className="truncate text-sm font-semibold">{PERSONA_NAMES[persona]}</div>
            </div>
          </div>
          <p className="mt-3 font-display text-[15px] italic leading-snug text-foreground/85">“{PERSONA_TAG[persona]}”</p>
        </CardSpotlight>
      </aside>

      <div className="min-w-0">
        <div className="mb-6 flex items-center gap-2 lg:hidden">
          {STEPS.map((s, i) => <span key={s.t} className={cn("h-1 flex-1 rounded-full", i <= step ? "bg-indigo-400" : "bg-white/10")} />)}
        </div>
        <AnimatePresence mode="wait">
          <motion.div key={step} initial={{ opacity: 0, x: 24, filter: "blur(6px)" }} animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, x: -24, filter: "blur(6px)" }} transition={{ duration: 0.3 }}>
            {step === 0 && (
              <section>
                <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">What do you already understand?</h2>
                <p className="mt-2 text-muted-foreground">Write it the way you'd tell a friend. I'll verify it with a few quick questions; nothing is taken at face value.</p>
                <div className="mt-6 flex flex-wrap gap-2">
                  {FIELDS.map(f => (
                    <button key={f} onClick={() => setField(f)}
                      className={cn("rounded-full border px-3.5 py-1.5 text-sm transition-all", field === f ? "border-indigo-400/60 bg-indigo-400/15 text-indigo-50" : "border-white/10 text-muted-foreground hover:text-foreground")}>
                      {f}
                    </button>
                  ))}
                </div>
                <div className="relative mt-5">
                  <Textarea value={background} onChange={e => setBackground(e.target.value)} rows={5} maxLength={2000}
                    placeholder="e.g. I know vectors, the dot product, softmax and basic neural networks. I've trained a small MLP in PyTorch."
                    className="min-h-36 resize-none rounded-2xl border-white/10 bg-white/[0.03] p-4 text-[15px] leading-relaxed" />
                  <span className="absolute bottom-3 right-4 text-xs text-muted-foreground">{background.length}/2000</span>
                </div>
                <div className="mt-4">
                  <div className="mb-2 text-xs uppercase tracking-wider text-muted-foreground">Quick add</div>
                  <div className="flex flex-wrap gap-2">
                    {QUICK.map(c => {
                      const on = background.toLowerCase().includes(c.toLowerCase());
                      return (
                        <button key={c} onClick={() => addChip(c)}
                          className={cn("rounded-lg border px-2.5 py-1 text-[13px] transition-all", on ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-200" : "border-white/10 bg-white/[0.02] text-muted-foreground hover:border-white/20 hover:text-foreground")}>
                          {on && <Check className="mr-1 inline size-3" />}{c}
                        </button>
                      );
                    })}
                    <button onClick={() => setBackground("")} className="rounded-lg border border-dashed border-white/15 px-2.5 py-1 text-[13px] text-muted-foreground hover:text-foreground">I'm new to ML</button>
                  </div>
                </div>
              </section>
            )}

            {step === 1 && (
              <section>
                <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">What do you want to understand?</h2>
                <p className="mt-2 text-muted-foreground">Pick a goal. The prerequisite graph will work out everything in between.</p>
                <div className="relative mt-6">
                  <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input value={query} onChange={e => setQuery(e.target.value)} placeholder="Type any ML topic, or search 190 concepts…"
                    onKeyDown={e => { if (e.key === "Enter" && query.trim()) { setGoal(results[0]?.id ?? query.trim()); setQuery(""); } }}
                    className="h-12 rounded-2xl border-white/10 bg-white/[0.03] pl-11 text-[15px]" />
                  {query.trim().length > 1 && (
                    <div className="absolute inset-x-0 top-14 z-20 overflow-hidden rounded-2xl border border-white/10 bg-popover/95 p-1.5 shadow-2xl backdrop-blur-xl">
                      {results.map(c => (
                        <button key={c.id} onClick={() => { setGoal(c.id); setQuery(""); }}
                          className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm hover:bg-white/[0.06]">
                          <span>{c.name}</span><span className="text-xs text-muted-foreground">{c.domain}</span>
                        </button>
                      ))}
                      {!results.some(c => c.name.toLowerCase() === query.trim().toLowerCase()) && (
                        <button onClick={() => { setGoal(query.trim()); setQuery(""); }}
                          className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-indigo-200 hover:bg-white/[0.06]">
                          <Sparkles className="size-4" /> Learn “{query.trim()}”
                          <span className="ml-auto text-xs text-muted-foreground">your own topic</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
                <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {(catalogue?.goals ?? []).map(g => (
                    <button key={g.id} onClick={() => setGoal(g.id)}
                      className={cn("group relative overflow-hidden rounded-2xl border p-4 text-left transition-all",
                        goal === g.id ? "border-indigo-400/60 bg-indigo-400/[0.1] glow-primary" : "border-white/10 bg-white/[0.02] hover:border-white/20")}>
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-medium">{g.name}</span>
                        {goal === g.id && <span className="flex size-5 items-center justify-center rounded-full bg-indigo-400 text-black"><Check className="size-3" /></span>}
                      </div>
                      <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                        <span>{g.domain}</span>
                        <span className="flex gap-0.5">{[1, 2, 3, 4, 5].map(n => <i key={n} className={cn("size-1.5 rounded-full", n <= g.difficulty ? "bg-indigo-300" : "bg-white/10")} />)}</span>
                      </div>
                    </button>
                  ))}
                  {!catalogue && Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-[88px] animate-pulse rounded-2xl border border-white/5 bg-white/[0.02]" />)}
                </div>
                {catalogue && !catalogue.goals.some(g => g.id === goal) && (
                  <div className="mt-4 flex items-center gap-3 rounded-xl border border-indigo-400/30 bg-indigo-400/[0.08] px-4 py-3 text-sm">
                    <Check className="size-4 text-indigo-300" />
                    <span className="text-muted-foreground">Selected:</span> <span className="font-medium text-foreground">{goalName}</span>
                    <button onClick={() => setGoal("transformer_architecture")} className="ml-auto text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">Change</button>
                  </div>
                )}
              </section>
            )}

            {step === 2 && (
              <section>
                <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">How do you like to learn?</h2>
                <p className="mt-2 text-muted-foreground">Pick a starting depth. You can change it, and your tutor, any time.</p>
                <div className="mt-6">
                  <div className="mb-2.5 text-xs uppercase tracking-wider text-muted-foreground">Preferred depth</div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {DEPTHS.map(d => (
                      <button key={d.id} onClick={() => setProfile(p => ({ ...p, preferred_depth: d.id }))}
                        className={cn("rounded-xl border p-3 text-left transition-all", profile.preferred_depth === d.id ? "border-indigo-400/60 bg-indigo-400/[0.1]" : "border-white/10 bg-white/[0.02] hover:border-white/20")}>
                        <div className="text-sm font-medium">{d.label}</div><div className="mt-0.5 text-xs text-muted-foreground">{d.hint}</div>
                      </button>
                    ))}
                  </div>
                </div>
                <details className="group mt-6 rounded-xl border border-white/10 bg-white/[0.02] open:bg-transparent">
                  <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm text-muted-foreground transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden">
                    <span>More options <span className="text-xs">(optional · maths, programming, learning style)</span></span>
                    <ArrowRight className="size-4 transition-transform group-open:rotate-90" />
                  </summary>
                  <div className="px-4 pb-4">
                <div className="mt-2 grid gap-6 sm:grid-cols-2">
                  {([["math_level", "Maths comfort", Brain], ["programming_level", "Programming", Code2]] as const).map(([k, label, Icon]) => (
                    <div key={k}>
                      <div className="mb-2.5 flex items-center gap-1.5 text-xs uppercase tracking-wider text-muted-foreground"><Icon className="size-3.5" />{label}</div>
                      <div className="flex rounded-xl border border-white/10 bg-white/[0.02] p-1">
                        {LEVELS.map(l => (
                          <button key={l} onClick={() => setProfile(p => ({ ...p, [k]: l }))}
                            className={cn("flex-1 rounded-lg px-2 py-1.5 text-sm capitalize transition-all", profile[k] === l ? "bg-white/10 text-foreground shadow" : "text-muted-foreground hover:text-foreground")}>{l}</button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-6">
                  <div className="mb-2.5 text-xs uppercase tracking-wider text-muted-foreground">I learn best by</div>
                  <div className="grid grid-cols-3 gap-2">
                    {([["visual", "Seeing it", Eye], ["reading", "Reading it", BookOpen], ["hands_on", "Doing it", Hand]] as const).map(([id, label, Icon]) => (
                      <button key={id} onClick={() => setProfile(p => ({ ...p, learning_preference: id }))}
                        className={cn("flex flex-col items-center gap-2 rounded-xl border p-3.5 text-sm transition-all", profile.learning_preference === id ? "border-indigo-400/60 bg-indigo-400/[0.1]" : "border-white/10 bg-white/[0.02] hover:border-white/20")}>
                        <Icon className="size-5 text-indigo-200" />{label}
                      </button>
                    ))}
                  </div>
                </div>
                  </div>
                </details>
                <motion.div key={persona} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                  className="mt-7 flex items-center gap-4 rounded-2xl border border-white/10 bg-gradient-to-r from-white/[0.04] to-transparent p-4 lg:hidden">
                  <PersonaAvatar id={persona} size="lg" />
                  <div><div className="text-xs text-muted-foreground">Matched tutor · {personaStyle(persona).vibe}</div><div className="font-semibold">{PERSONA_NAMES[persona]}</div>
                    <div className="font-display italic text-foreground/80">“{PERSONA_TAG[persona]}”</div></div>
                </motion.div>
              </section>
            )}
          </motion.div>
        </AnimatePresence>

        <div className="mt-10 flex items-center justify-between border-t border-white/[0.06] pt-6">
          <Button variant="ghost" onClick={() => setStep(s => Math.max(0, s - 1))} disabled={step === 0} className="rounded-full">
            <ArrowLeft /> Back
          </Button>
          {step < 2 ? (
            <Button onClick={() => setStep(s => s + 1)} className="rounded-full px-6">
              Continue <ArrowRight />
            </Button>
          ) : (
            <MovingBorderButton onClick={submit} className="px-6 py-2.5">
              <Sparkles className="size-4" /> Generate my learning path
            </MovingBorderButton>
          )}
        </div>
      </div>
    </div>
  );
}
