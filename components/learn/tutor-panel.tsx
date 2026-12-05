"use client";
import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { Activity, ArrowUp, BookMarked, CircleAlert, Map as MapIcon, MessagesSquare } from "lucide-react";
import { Text } from "@/app/lesson/LessonRenderer";
import type { TextBlock } from "@/app/lesson/schema";
import { useLearn } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { PersonaAvatar } from "./persona-avatar";
import { TraceTimeline } from "./trace-timeline";
import { ConceptGraph, GraphLegend } from "./concept-graph";

function Dots() {
  return (
    <span className="flex gap-1 py-2">
      {[0, 1, 2].map(i => <motion.i key={i} className="size-1.5 rounded-full bg-zinc-400" animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 1, repeat: Infinity, delay: i * 0.15 }} />)}
    </span>
  );
}

export function Chat() {
  const { chat, chatBusy, ask, explain, lesson, persona, nextConcept } = useLearn();
  const [input, setInput] = useState("");
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [chat]);
  const name = lesson?.concept.name;
  const chips = [
    ...(name ? [`Why is ${name} in my path?`, `What's a common mistake with ${name}?`] : []),
    ...(nextConcept && nextConcept.name !== name ? [`How does this lead to ${nextConcept.name}?`] : []),
  ];
  const send = (q: string) => { const t = q.trim(); if (!t || chatBusy) return; setInput(""); void ask(t); };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-4 p-4">
          {chat.length === 0 && (
            <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
              <div className="mb-2 flex items-center gap-2"><PersonaAvatar id={persona?.id} size="sm" /><span className="text-sm font-medium">{persona?.name ?? "Your tutor"}</span></div>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Interrupt me any time. Ask about {name ? <b className="text-foreground">{name}</b> : "the lesson"} and you'll keep your place. Questions like “why is X in my path?” are answered straight from your prerequisite graph.
              </p>
            </div>
          )}
          {chat.map(m => m.role === "user" ? (
            <motion.div key={m.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex justify-end">
              <div className="max-w-[85%] rounded-2xl rounded-br-md bg-indigo-500/90 px-3.5 py-2 text-sm text-white">{m.text}</div>
            </motion.div>
          ) : (
            <motion.div key={m.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex gap-2.5">
              <PersonaAvatar id={persona?.id} size="sm" className="mt-0.5" />
              <div className="min-w-0 flex-1 space-y-3 rounded-2xl rounded-tl-md border border-white/[0.07] bg-white/[0.025] px-3.5 py-2.5 [&_p]:!text-sm [&_p]:!leading-relaxed">
                {m.pending ? <Dots /> : m.error ? <p className="flex items-center gap-1.5 text-sm text-rose-300"><CircleAlert className="size-4" />{m.text}</p> : (
                  <>
                    {m.kind === "why" && <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300">Answered by the graph</div>}
                    {(m.blocks ?? []).map((b, i) => <Text key={i} b={b as TextBlock} />)}
                    {!!m.sources?.length && <div className="flex flex-wrap gap-1 pt-1">{m.sources.slice(0, 3).map(s => (
                      <span key={s.source} className="flex items-center gap-1 rounded-md bg-white/[0.04] px-1.5 py-0.5 text-[10px] text-muted-foreground"><BookMarked className="size-2.5" />{s.source.split(",")[0]} {s.date}</span>
                    ))}</div>}
                  </>
                )}
              </div>
            </motion.div>
          ))}
          <div ref={end} />
        </div>
      </ScrollArea>
      <div className="border-t border-white/[0.06] p-3">
        {!chatBusy && (
          <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
            {chips.map(c => <button key={c} onClick={() => send(c)} className="shrink-0 rounded-full border border-white/10 bg-white/[0.02] px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-indigo-400/40 hover:text-foreground">{c}</button>)}
            {["simpler", "analogy"].map(m => (
              <button key={m} onClick={() => explain(m, m === "simpler" ? "Explain it more simply" : "Give me an analogy")}
                className="shrink-0 rounded-full border border-white/10 bg-white/[0.02] px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-indigo-400/40 hover:text-foreground">
                {m === "simpler" ? "Simpler please" : "Analogy"}
              </button>
            ))}
          </div>
        )}
        <form onSubmit={e => { e.preventDefault(); send(input); }} className="relative">
          <textarea value={input} onChange={e => setInput(e.target.value)} rows={2} maxLength={1000}
            onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }}
            placeholder={name ? `Ask about ${name}…` : "Ask your tutor…"} aria-label="Ask a follow-up question"
            className="w-full resize-none rounded-xl border border-white/10 bg-white/[0.03] py-2.5 pl-3.5 pr-12 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-indigo-400/50" />
          <button type="submit" disabled={!input.trim() || chatBusy} aria-label="Send"
            className="absolute bottom-3 right-2.5 flex size-8 items-center justify-center rounded-lg bg-indigo-500 text-white transition-opacity disabled:opacity-30">
            <ArrowUp className="size-4" />
          </button>
        </form>
      </div>
    </div>
  );
}

export function TutorPanel({ tab, setTab }: { tab: string; setTab: (t: string) => void }) {
  const { traces, plan, completed, lesson, openLesson } = useLearn();
  return (
    <Tabs value={tab} onValueChange={setTab} className="flex h-full min-h-0 flex-col gap-0">
      <div className="border-b border-white/[0.06] p-2">
        <TabsList className="grid w-full grid-cols-3 bg-white/[0.03]">
          <TabsTrigger value="tutor" className="gap-1.5 text-xs"><MessagesSquare className="size-3.5" />Tutor</TabsTrigger>
          <TabsTrigger value="trace" className="gap-1.5 text-xs"><Activity className="size-3.5" />Trace{traces.length > 0 && <span className="rounded bg-white/10 px-1 font-mono text-[10px]">{traces.length}</span>}</TabsTrigger>
          <TabsTrigger value="map" className="gap-1.5 text-xs"><MapIcon className="size-3.5" />Map</TabsTrigger>
        </TabsList>
      </div>
      <TabsContent value="tutor" className="mt-0 min-h-0 flex-1"><Chat /></TabsContent>
      <TabsContent value="trace" className="mt-0 min-h-0 flex-1"><ScrollArea className="h-full"><div className="p-4"><TraceTimeline traces={traces} /></div></ScrollArea></TabsContent>
      <TabsContent value="map" className={cn("mt-0 min-h-0 flex-1 flex-col", "data-[state=active]:flex")}>
        {plan && <div className="min-h-0 flex-1"><ConceptGraph plan={plan} completed={completed} current={lesson?.concept.id} focus onPick={id => openLesson(id)} /></div>}
        <GraphLegend className="border-t border-white/[0.06] p-3" />
      </TabsContent>
    </Tabs>
  );
}
