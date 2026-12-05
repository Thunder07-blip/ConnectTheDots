"use client";
import { motion } from "motion/react";
import { Activity, Bot, Database, GitBranch, HardDrive, Search, ShieldCheck, Wrench, Zap } from "lucide-react";
import type { TraceEntry } from "@/lib/store";
import type { TraceStep } from "@/lib/types";
import { cn } from "@/lib/utils";

const KIND: Record<TraceStep["kind"], { icon: typeof Bot; color: string; label: string }> = {
  graph: { icon: GitBranch, color: "text-emerald-300 bg-emerald-400/10 border-emerald-400/25", label: "graph" },
  retrieve: { icon: Search, color: "text-cyan-300 bg-cyan-400/10 border-cyan-400/25", label: "retrieve" },
  llm: { icon: Bot, color: "text-violet-300 bg-violet-400/10 border-violet-400/25", label: "llm" },
  validate: { icon: ShieldCheck, color: "text-amber-300 bg-amber-400/10 border-amber-400/25", label: "validate" },
  tool: { icon: Wrench, color: "text-sky-300 bg-sky-400/10 border-sky-400/25", label: "tool" },
  cache: { icon: Zap, color: "text-fuchsia-300 bg-fuchsia-400/10 border-fuchsia-400/25", label: "cache" },
  store: { icon: HardDrive, color: "text-zinc-300 bg-zinc-400/10 border-zinc-400/25", label: "store" },
};

const fmt = (ms: number) => (ms >= 1000 ? `${(ms / 1000).toFixed(1)}s` : `${ms}ms`);

export function TraceList({ steps }: { steps: TraceStep[] }) {
  return (
    <ol className="relative space-y-1.5 border-l border-white/[0.07] pl-4">
      {steps.map((s, i) => {
        const k = KIND[s.kind] ?? KIND.tool;
        const Icon = k.icon;
        const extra = [s.model && String(s.model), s.tier && `${s.tier} tier`, typeof s.chunks === "number" && `${s.chunks} chunks`,
          typeof s.anchors === "number" && `${s.anchors} anchors`, typeof s.tokens === "number" && `~${s.tokens} ctx tokens`,
          typeof s.steps === "number" && `${s.steps} steps`, typeof s.tool_results === "number" && `${s.tool_results} tool results`,
          typeof s.issues === "number" && s.issues > 0 && `${s.issues} issues`, typeof s.attempts === "number" && s.attempts > 1 && `${s.attempts} attempts`,
          typeof s.tokens_out === "number" && `${s.tokens_out} tokens out`].filter(Boolean);
        return (
          <motion.li key={i} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }} className="relative">
            <span className={cn("absolute -left-[22.5px] top-2 size-2 rounded-full border border-background", s.ok ? "bg-white/40" : "bg-rose-400")} />
            <div className="flex items-start gap-2 rounded-lg px-2 py-1.5 hover:bg-white/[0.03]">
              <span className={cn("mt-px flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[10px] uppercase", k.color)}>
                <Icon className="size-3" />{k.label}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className={cn("truncate font-mono text-xs", s.ok ? "text-zinc-200" : "text-rose-300")}>{s.name}</span>
                  <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">{fmt(s.ms)}</span>
                </div>
                {extra.length > 0 && <div className="truncate text-[11px] text-muted-foreground">{extra.join(" · ")}</div>}
                {s.error && <div className="truncate text-[11px] text-rose-300/80">{s.error}</div>}
              </div>
            </div>
          </motion.li>
        );
      })}
    </ol>
  );
}

export function TraceTimeline({ traces }: { traces: TraceEntry[] }) {
  if (!traces.length) return (
    <div className="flex flex-col items-center justify-center gap-2 py-16 text-center text-sm text-muted-foreground">
      <Activity className="size-6 opacity-50" />Every pipeline run shows up here, step by step.
    </div>
  );
  return (
    <div className="space-y-5">
      <p className="text-xs leading-relaxed text-muted-foreground">
        One deterministic orchestrator: each learner action runs a fixed pipeline. The LLM only fills content; graph, tools and validators decide everything else.
      </p>
      {traces.map(t => {
        const total = t.steps.reduce((a, s) => a + s.ms, 0);
        const llm = t.steps.filter(s => s.kind === "llm").length;
        return (
          <div key={t.id}>
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-1.5 text-sm font-medium"><Database className="size-3.5 shrink-0 text-indigo-300" /><span className="truncate">{t.label}</span></span>
              <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">{llm} LLM call{llm === 1 ? "" : "s"} · {fmt(total)}</span>
            </div>
            <TraceList steps={t.steps} />
          </div>
        );
      })}
    </div>
  );
}
