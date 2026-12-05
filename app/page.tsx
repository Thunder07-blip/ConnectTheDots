"use client";
import Link from "next/link";
import { motion } from "motion/react";
import {
  ArrowRight, BookOpen, Bot, Brain, CircleCheck, Compass, Cpu, Database, GitBranch, Layers, Lightbulb, ListChecks,
  Network, Route, ShieldCheck, Sigma, Sparkles, Target, Waypoints, Workflow, Zap,
} from "lucide-react";
import { SiteHeader } from "@/components/site/header";
import { HeroGraph } from "@/components/site/hero-graph";
import { Logo } from "@/components/site/brand";
import {
  Aurora, BackgroundBeams, BentoGrid, BentoItem, CardSpotlight, FlipWords, Meteors, MovingBorderButton, Spotlight, TextGenerate,
} from "@/components/aceternity/effects";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PERSONA_STYLE } from "@/lib/personas";
import { cn } from "@/lib/utils";

const fade = { initial: { opacity: 0, y: 24 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: "-80px" }, transition: { duration: 0.6 } };

const LOOP = [
  { icon: Compass, title: "Profile", text: "Share your background, goal and how you like to learn. A tutor persona is matched to you." },
  { icon: ListChecks, title: "Assess", text: "Short questions verify what you claim to know. Self-report is never taken at face value." },
  { icon: Network, title: "Map", text: "Your verified knowledge is laid over a 190-concept prerequisite graph of ML and DL." },
  { icon: Route, title: "Plan", text: "Missing links become an ordered path. The graph decides the order, never the LLM." },
  { icon: Lightbulb, title: "Teach", text: "Lessons bridge from what you know, say where each analogy stops, and render real visuals." },
  { icon: CircleCheck, title: "Evaluate", text: "Checks and teach-back grading update your map in real time, and the path replans." },
];

const PERSONAS = [
  { id: "rahul_verma", name: "Rahul Verma", tagline: "You already know more than you think. Let's connect it.", text: "Calm senior-engineer mentor. Plain English first, strictly structured." },
  { id: "ananya_iyer", name: "Ananya Iyer", tagline: "If you can picture it, you can understand it.", text: "Warm storyteller. Everyday analogies, maths late and gentle." },
  { id: "vikram_rao", name: "Prof. Vikram Rao", tagline: "Precision is kindness.", text: "Formal and exact. Defines every symbol, shapes on every operation." },
  { id: "karthik_reddy", name: "Karthik Reddy", tagline: "Don't take my word for it. Run it.", text: "Direct and hands-on. Tensors in plain view, learns by breaking things." },
];

const JOBS = [
  ["J1", "Extract knowledge", "fast"], ["J2", "Make diagnostic", "fast"], ["J3", "Grade answers", "strong"],
  ["J4", "Write lesson", "strong"], ["J5", "Fill visual spec", "fast"], ["J6", "Answer follow-up", "fast"],
  ["J7", "Explain differently", "strong"], ["J8", "Repair invalid output", "same tier"],
];

export default function Home() {
  return (
    <div className="relative min-h-dvh overflow-x-clip">
      <SiteHeader />

      {/* ---------------------------------------------------------------- hero */}
      <section className="relative isolate overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-grid mask-radial opacity-60" />
        <Spotlight className="-top-40 left-0 md:-top-20 md:left-60" fill="#a5b4fc" />
        <BackgroundBeams className="-z-10 opacity-70" />
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-6 pb-20 pt-16 md:pt-24 lg:grid-cols-[1.05fr_1fr]">
          <div>
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
              <Badge variant="outline" className="mb-6 gap-1.5 rounded-full border-indigo-400/30 bg-indigo-400/10 px-3 py-1 text-indigo-200">
                <Sparkles className="size-3.5" /> Personalized AI tutor for ML and Deep Learning
              </Badge>
            </motion.div>
            <h1 className="text-balance text-5xl font-semibold leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl">
              <TextGenerate words="Don't start from the beginning." />
              <br />
              <span className="font-display text-[1.08em] font-normal italic text-gradient">
                <TextGenerate words="Start from what you know." delay={0.35} />
              </span>
            </h1>
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9, duration: 0.6 }}
              className="mt-6 max-w-xl text-pretty text-lg leading-relaxed text-muted-foreground">
              ConnectTheDots verifies what you actually understand, maps the missing prerequisites to{" "}
              <FlipWords words={["Transformers", "Backpropagation", "CNNs", "RAG", "Diffusion models", "LoRA"]} className="font-medium text-foreground" />,
              and teaches every new idea as a bridge from a concept you already own, naming exactly where each analogy breaks.
            </motion.p>
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.1, duration: 0.5 }}
              className="mt-9 flex flex-wrap items-center gap-4">
              <Link href="/learn">
                <MovingBorderButton className="px-7 py-3.5 text-[15px]">
                  Start learning <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                </MovingBorderButton>
              </Link>
              <Link href="/papers"
                className="group inline-flex items-center gap-2 rounded-full border border-indigo-400/40 bg-indigo-400/10 px-6 py-3.5 text-[15px] font-medium text-indigo-100 shadow-[0_0_32px_-8px_rgba(129,140,248,.55)] transition-all hover:border-indigo-300/70 hover:bg-indigo-400/15">
                <BookOpen className="size-4" /> Research papers explained
                <span className="rounded-full bg-indigo-400/20 px-2 py-0.5 text-[11px] font-semibold">20</span>
              </Link>
              <Button asChild variant="ghost" size="lg" className="rounded-full text-muted-foreground">
                <a href="#how">See how it works</a>
              </Button>
            </motion.div>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.3 }}
              className="mt-10 flex flex-wrap gap-x-8 gap-y-3 text-sm text-muted-foreground">
              {[["190", "concepts"], ["478", "prerequisite edges"], ["4", "tutor personas"], ["8", "LLM jobs, 1 orchestrator"]].map(([n, l]) => (
                <div key={l}><span className="font-semibold text-foreground">{n}</span> {l}</div>
              ))}
            </motion.div>
          </div>
          <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.3, duration: 0.8 }}
            className="relative">
            <div className="absolute -inset-6 -z-10 rounded-[2rem] bg-gradient-to-tr from-indigo-500/20 via-violet-500/10 to-cyan-400/20 blur-3xl" />
            <div className="glass rounded-3xl border border-white/10 p-4 shadow-2xl sm:p-6">
              <div className="mb-3 flex items-center justify-between text-xs text-muted-foreground">
                <span className="flex items-center gap-2"><GitBranch className="size-3.5" /> Your path to Transformers</span>
                <span className="rounded-full bg-emerald-400/10 px-2 py-0.5 text-emerald-300">3 verified · 6 to learn</span>
              </div>
              <HeroGraph />
            </div>
          </motion.div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- problem */}
      <section className="mx-auto max-w-7xl px-6 py-16">
        <motion.div {...fade} className="grid gap-4 md:grid-cols-3">
          {[
            { icon: Layers, t: "Knowledge is fragmented", d: "You know tokens, embeddings and vector spaces, yet nobody shows how they become self-attention." },
            { icon: BookOpen, t: "Courses ignore what you know", d: "Fixed syllabi repeat what you've mastered and skim past the hidden prerequisite you're missing." },
            { icon: Bot, t: "Chatbots don't verify", d: "A general assistant believes whatever you claim and forgets it. Nothing tracks what you truly understand." },
          ].map(({ icon: Icon, t, d }) => (
            <CardSpotlight key={t} className="p-6">
              <Icon className="mb-4 size-5 text-rose-300" />
              <h3 className="mb-1.5 font-semibold">{t}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{d}</p>
            </CardSpotlight>
          ))}
        </motion.div>
      </section>

      {/* ---------------------------------------------------------------- bento */}
      <section id="how" className="mx-auto max-w-7xl scroll-mt-20 px-6 py-16">
        <motion.div {...fade} className="mb-12 max-w-2xl">
          <p className="mb-3 text-sm font-medium uppercase tracking-[0.2em] text-indigo-300">Three layers of intelligence</p>
          <h2 className="text-balance text-4xl font-semibold tracking-tight sm:text-5xl">
            The graph decides <span className="font-display font-normal italic text-gradient">what</span>. The tutor decides <span className="font-display font-normal italic text-gradient">how</span>.
          </h2>
        </motion.div>
        <motion.div {...fade}>
          <BentoGrid>
            <BentoItem className="md:col-span-2" icon={<ShieldCheck className="size-4" />} title="Verified knowledge, not self-report"
              description="A short diagnostic separates what you claim from what you can demonstrate. Only verified concepts become anchors for new lessons."
              header={<DiagnosticVisual />} />
            <BentoItem icon={<Waypoints className="size-4" />} title="Connection bridges with limits"
              description="Every lesson connects to something you know and states where the connection stops, so analogies never mislead."
              header={<BridgeVisual />} />
            <BentoItem icon={<Sigma className="size-4" />} title="Real visuals, real numbers"
              description="Attention heatmaps, flow diagrams, equations and charts. Numbers come from code, never from the model."
              header={<HeatVisual />} />
            <BentoItem className="md:col-span-2" icon={<Workflow className="size-4" />} title="One deterministic orchestrator"
              description="A learner action selects a fixed pipeline. Each step is a graph tool or one schema-validated LLM job, with repair and a fallback ladder. You can watch the trace live."
              header={<TraceVisual />} />
          </BentoGrid>
        </motion.div>
      </section>

      {/* ---------------------------------------------------------------- loop */}
      <section className="relative mx-auto max-w-7xl px-6 py-20">
        <motion.div {...fade} className="mb-12 text-center">
          <p className="mb-3 text-sm font-medium uppercase tracking-[0.2em] text-cyan-300">The learning loop</p>
          <h2 className="text-4xl font-semibold tracking-tight sm:text-5xl">Teach → Verify → Update</h2>
        </motion.div>
        <div className="relative grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {LOOP.map(({ icon: Icon, title, text }, i) => (
            <motion.div key={title} {...fade} transition={{ duration: 0.5, delay: i * 0.07 }}>
              <CardSpotlight className="h-full p-6">
                <div className="mb-4 flex items-center gap-3">
                  <span className="flex size-9 items-center justify-center rounded-xl border border-white/10 bg-gradient-to-b from-white/10 to-transparent">
                    <Icon className="size-4 text-indigo-200" />
                  </span>
                  <span className="font-mono text-xs text-muted-foreground">0{i + 1}</span>
                </div>
                <h3 className="mb-1.5 text-lg font-semibold">{title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{text}</p>
              </CardSpotlight>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ---------------------------------------------------------------- personas */}
      <section className="mx-auto max-w-7xl px-6 py-20">
        <motion.div {...fade} className="mb-12 flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="mb-3 text-sm font-medium uppercase tracking-[0.2em] text-amber-300">Four tutors, one set of facts</p>
            <h2 className="text-4xl font-semibold tracking-tight sm:text-5xl">Pick the voice that clicks.</h2>
          </div>
          <p className="max-w-md text-muted-foreground">Equations, shapes and code are identical across personas. Only the order and the tone change. Miss two checks and you'll be offered another tutor.</p>
        </motion.div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PERSONAS.map((p, i) => {
            const s = PERSONA_STYLE[p.id];
            return (
              <motion.div key={p.id} {...fade} transition={{ duration: 0.5, delay: i * 0.08 }}>
                <CardSpotlight className="h-full p-6">
                  <div className={cn("mb-5 flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br text-sm font-bold text-black/80 shadow-lg", s.gradient)}>{s.initials}</div>
                  <div className="text-xs uppercase tracking-wider text-muted-foreground">{s.vibe}</div>
                  <h3 className="mt-1 text-lg font-semibold">{p.name}</h3>
                  <p className="mt-3 font-display text-lg italic leading-snug text-foreground/90">“{p.tagline}”</p>
                  <p className="mt-3 text-sm text-muted-foreground">{p.text}</p>
                </CardSpotlight>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* ---------------------------------------------------------------- orchestrator */}
      <section className="mx-auto max-w-7xl px-6 py-20">
        <motion.div {...fade} className="grid items-center gap-10 lg:grid-cols-2">
          <div>
            <p className="mb-3 text-sm font-medium uppercase tracking-[0.2em] text-emerald-300">Under the hood</p>
            <h2 className="text-4xl font-semibold tracking-tight sm:text-5xl">Guardrails at every step.</h2>
            <ul className="mt-8 space-y-4 text-muted-foreground">
              {[
                [Database, "Concept id whitelist: hallucinated prerequisites are dropped before you ever see them."],
                [ShieldCheck, "Every lesson must carry a connect block with its limit and a final knowledge check."],
                [Zap, "Invalid output is repaired once, then falls back to a simpler visual, then to a plain card. Never an error."],
                [Cpu, "Model fallback chain, per-model cool-down and an offline generator, so lessons keep flowing."],
                [Target, "Answers never leave the server. Checks are graded by the orchestrator, not the browser."],
              ].map(([Icon, t], i) => {
                const I = Icon as typeof Database;
                return <li key={i} className="flex gap-3"><I className="mt-0.5 size-5 shrink-0 text-emerald-300" /><span>{t as string}</span></li>;
              })}
            </ul>
          </div>
          <div className="glass relative overflow-hidden rounded-3xl border border-white/10 p-6">
            <Meteors number={10} />
            <div className="relative grid grid-cols-2 gap-3">
              {JOBS.map(([id, name, tier]) => (
                <div key={id} className="rounded-xl border border-white/10 bg-black/30 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-indigo-300">{id}</span>
                    <span className={cn("rounded-full px-2 py-0.5 text-[10px] uppercase tracking-wide",
                      tier === "strong" ? "bg-violet-400/15 text-violet-200" : tier === "fast" ? "bg-cyan-400/15 text-cyan-200" : "bg-zinc-400/15 text-zinc-300")}>{tier}</span>
                  </div>
                  <div className="mt-1.5 text-sm font-medium">{name}</div>
                </div>
              ))}
            </div>
            <div className="relative mt-4 flex items-center justify-between rounded-xl border border-emerald-400/20 bg-emerald-400/5 px-4 py-3 text-sm">
              <span className="flex items-center gap-2 text-emerald-200"><Brain className="size-4" /> Graph engine · Retriever · Data tools · Validators · Store</span>
            </div>
          </div>
        </motion.div>
      </section>

      {/* ---------------------------------------------------------------- CTA */}
      <section className="relative mx-auto max-w-7xl px-6 pb-24 pt-10">
        <div className="relative isolate overflow-hidden rounded-[2rem] border border-white/10 px-6 py-20 text-center">
          <Aurora />
          <div className="absolute inset-0 -z-10 bg-dots opacity-40" />
          <h2 className="relative mx-auto max-w-3xl text-balance text-4xl font-semibold tracking-tight sm:text-6xl">
            Connect the dots to <span className="font-display font-normal italic text-gradient">Transformers</span> today.
          </h2>
          <p className="relative mx-auto mt-5 max-w-xl text-muted-foreground">Three minutes to a verified map of what you know and a path built just for you.</p>
          <div className="relative mt-9 flex justify-center">
            <Link href="/learn"><MovingBorderButton className="px-8 py-4 text-base">Build my learning path <ArrowRight className="size-4" /></MovingBorderButton></Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/[0.06]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-8 text-sm text-muted-foreground">
          <div className="flex items-center gap-2"><Logo className="h-5 w-8" /> ConnectTheDots AI</div>
          <div>Graph decides prerequisites · AI decides explanation</div>
        </div>
      </footer>
    </div>
  );
}

/* ---- small decorative visuals for the bento grid ---- */
function DiagnosticVisual() {
  const rows = [["Tokens", "Demonstrated", "bg-emerald-400/15 text-emerald-300"], ["Embeddings", "Understood", "bg-indigo-400/15 text-indigo-200"],
    ["Matrix multiplication", "Emerging", "bg-amber-400/15 text-amber-200"], ["Softmax", "Claimed · verifying", "bg-zinc-400/15 text-zinc-300"]];
  return (
    <div className="flex w-full flex-col justify-center gap-2 bg-gradient-to-br from-indigo-500/10 to-transparent p-4">
      {rows.map(([n, s, c], i) => (
        <motion.div key={n} initial={{ opacity: 0, x: -12 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.1 }}
          className="flex items-center justify-between rounded-lg border border-white/5 bg-black/30 px-3 py-2 text-sm">
          <span>{n}</span><span className={cn("rounded-full px-2 py-0.5 text-xs", c)}>{s}</span>
        </motion.div>
      ))}
    </div>
  );
}
function BridgeVisual() {
  return (
    <div className="flex w-full flex-col items-center justify-center gap-3 bg-gradient-to-br from-emerald-500/10 to-transparent p-4 text-sm">
      <div className="flex gap-2"><span className="rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1 text-emerald-200">Embeddings</span><span className="rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1 text-emerald-200">Dot product</span></div>
      <ArrowRight className="size-4 rotate-90 text-muted-foreground" />
      <span className="rounded-lg border border-indigo-400/40 bg-indigo-400/15 px-3 py-1 text-indigo-100">Self-attention</span>
      <span className="text-center text-xs text-muted-foreground">Stops here: attention uses learned Q/K/V projections, not raw similarity.</span>
    </div>
  );
}
function HeatVisual() {
  const w = [[.6, .1, .1, .2], [.1, .7, .1, .1], [.05, .55, .3, .1], [.2, .1, .1, .6]];
  return (
    <div className="flex w-full items-center justify-center bg-gradient-to-br from-amber-500/10 to-transparent p-4">
      <div className="grid grid-cols-4 gap-1.5">
        {w.flat().map((v, i) => (
          <motion.div key={i} initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ delay: i * 0.03 }}
            className="size-8 rounded-md" style={{ background: `rgba(251,191,36,${0.08 + v * 0.9})` }} />
        ))}
      </div>
    </div>
  );
}
function TraceVisual() {
  const steps = [["graph", "engine.plan", "2ms"], ["graph", "build_llm_context", "3ms"], ["retrieve", "retriever.for_concept", "1ms"],
    ["llm", "j4_lesson · gemini", "9.8s"], ["validate", "validate_blocks", "0ms"], ["tool", "data_tools + visual validators", "1ms"]];
  const col: Record<string, string> = { graph: "text-emerald-300", retrieve: "text-cyan-300", llm: "text-violet-300", validate: "text-amber-300", tool: "text-sky-300" };
  return (
    <div className="flex w-full flex-col justify-center gap-1.5 bg-gradient-to-br from-violet-500/10 to-transparent p-4 font-mono text-xs">
      {steps.map(([k, n, ms], i) => (
        <motion.div key={n} initial={{ opacity: 0, y: 6 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.12 }}
          className="flex items-center gap-3 rounded-md border border-white/5 bg-black/30 px-3 py-1.5">
          <span className={cn("w-16", col[k])}>{k}</span><span className="flex-1 truncate text-zinc-300">{n}</span><span className="text-muted-foreground">{ms}</span>
        </motion.div>
      ))}
    </div>
  );
}
