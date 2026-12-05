"use client";
import { create } from "zustand";
import { toast } from "sonner";
import type { LessonBlock } from "@/app/lesson/schema";
import { api, ApiError, LEARNER_KEY, newLearnerId, onLostLearner } from "./api";
import type { DiagQ, Depth, Learner, LessonRes, Persona, Plan, Profile, StartRes, TraceStep } from "./types";

export type Phase = "boot" | "onboarding" | "starting" | "diagnostic" | "reveal" | "workspace";
export type ChatMsg = {
  id: number; role: "user" | "tutor"; text?: string; blocks?: LessonBlock[]; kind?: string;
  sources?: { source: string; date: string }[]; pending?: boolean; error?: boolean;
};
export type TraceEntry = { id: number; label: string; at: number; steps: TraceStep[] };

type State = {
  learnerId: string;
  phase: Phase;
  llm: string;
  goal: { id: string; name: string } | null;
  plan: Plan | null;
  learner: Learner;
  completed: string[];
  persona: Persona | null;
  depth: Depth;
  startInfo: Pick<StartRes, "claims" | "needs_clarification"> | null;
  diagnostic: DiagQ[];
  diagIndex: number;
  diagScore: { right: number; total: number };
  lesson: LessonRes | null;
  lessonLoading: string | null;   // concept id being loaded ("" = next)
  lessonError: string | null;
  checkPassed: Record<string, boolean>;
  nextConcept: { id: string; name: string } | null;
  offerSwitch: Persona[] | null;
  chat: ChatMsg[];
  chatBusy: boolean;
  traces: TraceEntry[];
};

type Actions = {
  boot: () => Promise<void>;
  start: (background: string, goal: string, profile: Profile) => Promise<void>;
  answerDiag: (q: DiagQ, choice: number) => Promise<{ correct: boolean; correct_index: number; feedback?: string }>;
  nextDiag: () => void;
  finishReveal: () => void;
  openLesson: (concept?: string) => Promise<void>;
  gradeCheck: (checkId: string, choice: number) => Promise<{ correct: boolean; correct_index: number; feedback?: string }>;
  ask: (question: string) => Promise<void>;
  explain: (mode: string, label: string) => Promise<void>;
  teachBack: (answer: string) => ReturnType<typeof api.teachback>;
  switchPersona: (id: string) => Promise<void>;
  setDepth: (d: Depth) => Promise<void>;
  refreshPlan: () => Promise<void>;
  reset: () => Promise<void>;
};

let seq = 1;
const traceEntry = (label: string, steps?: TraceStep[]): TraceEntry => ({ id: seq++, label, at: Date.now(), steps: steps ?? [] });
const errMsg = (e: unknown) => (e instanceof ApiError ? e.message : (e as Error)?.message || "Something went wrong");

export const useLearn = create<State & Actions>()((set, get) => {
  const pushTrace = (label: string, steps?: TraceStep[]) => {
    if (!steps?.length) return;
    set(s => ({ traces: [traceEntry(label, steps), ...s.traces].slice(0, 25) }));
  };
  const say = (m: Omit<ChatMsg, "id">) => { const id = seq++; set(s => ({ chat: [...s.chat, { ...m, id }] })); return id; };
  const patchMsg = (id: number, m: Partial<ChatMsg>) => set(s => ({ chat: s.chat.map(x => (x.id === id ? { ...x, ...m } : x)) }));

  onLostLearner(() => {
    if (typeof window !== "undefined") localStorage.removeItem(LEARNER_KEY);
    if (get().phase === "onboarding") return;
    set({ learnerId: newLearnerId(), phase: "onboarding", plan: null, lesson: null, lessonError: null, lessonLoading: null, chat: [], chatBusy: false });
    toast.message("Let's set up your path again", { description: "Your previous session ended. It only takes a few seconds." });
  });

  return {
    learnerId: "", phase: "boot", llm: "", goal: null, plan: null, learner: { concepts: {} }, completed: [], persona: null,
    depth: "intuition", startInfo: null, diagnostic: [], diagIndex: 0, diagScore: { right: 0, total: 0 }, lesson: null,
    lessonLoading: null, lessonError: null, checkPassed: {}, nextConcept: null, offerSwitch: null, chat: [], chatBusy: false, traces: [],

    boot: async () => {
      const saved = typeof window !== "undefined" ? localStorage.getItem(LEARNER_KEY) : null;
      if (!saved) { set({ learnerId: newLearnerId(), phase: "onboarding" }); return; }
      try {
        const p = await api.plan(saved);
        pushTrace("Resume (P6)", p.trace);
        set({
          learnerId: saved, llm: p.llm, goal: p.goal, plan: p.plan, learner: p.learner, completed: p.completed,
          persona: p.persona, depth: p.depth, diagnostic: p.pending, diagIndex: 0,
          nextConcept: p.next_concept ? { id: p.next_concept, name: p.next_name ?? p.next_concept } : null,
          phase: p.pending.length ? "diagnostic" : "workspace",
        });
        if (!p.pending.length) void get().openLesson(p.current ?? undefined);
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) { localStorage.removeItem(LEARNER_KEY); set({ learnerId: newLearnerId(), phase: "onboarding" }); }
        else if (get().phase === "onboarding") { /* already recovered */ }
        else { set({ learnerId: saved, phase: "onboarding" }); toast.error(errMsg(e)); }
      }
    },

    start: async (background, goal, profile) => {
      const id = get().learnerId || newLearnerId();
      set({ phase: "starting", learnerId: id });
      try {
        const r = await api.start(id, background, goal, profile);
        if (r.status !== "ok") {
          set({ phase: "onboarding" });
          toast.error("I couldn't match that goal to a concept.", { description: r.candidates?.map(c => c.name).join(", ") });
          return;
        }
        localStorage.setItem(LEARNER_KEY, id);
        pushTrace("Set goal & diagnose (P1)", r.trace);
        set({
          goal: r.goal, plan: r.plan, persona: r.persona, depth: r.depth, startInfo: { claims: r.claims, needs_clarification: r.needs_clarification },
          diagnostic: r.diagnostic, diagIndex: 0, diagScore: { right: 0, total: 0 }, completed: [], learner: { concepts: {} },
          chat: [], lesson: null, checkPassed: {}, phase: r.diagnostic.length ? "diagnostic" : "reveal",
        });
        void get().refreshPlan();
      } catch (e) {
        set({ phase: "onboarding" });
        toast.error("Couldn't build your path", { description: errMsg(e) });
      }
    },

    answerDiag: async (q, choice) => {
      const r = await api.diag(get().learnerId, q.id, choice);
      pushTrace(`Diagnostic · ${q.concept_name}`, r.trace);
      set(s => ({ plan: r.plan, diagScore: { right: s.diagScore.right + (r.correct ? 1 : 0), total: s.diagScore.total + 1 } }));
      return r;
    },
    nextDiag: () => {
      const { diagIndex, diagnostic } = get();
      if (diagIndex + 1 < diagnostic.length) set({ diagIndex: diagIndex + 1 });
      else { set({ phase: "reveal", diagnostic: [] }); void get().refreshPlan(); }
    },
    finishReveal: () => { set({ phase: "workspace" }); void get().openLesson(); },

    refreshPlan: async () => {
      try {
        const p = await api.plan(get().learnerId);
        set({ plan: p.plan, learner: p.learner, completed: p.completed, persona: p.persona, depth: p.depth, goal: p.goal, llm: p.llm,
              nextConcept: p.next_concept ? { id: p.next_concept, name: p.next_name ?? p.next_concept } : null });
      } catch { /* non-fatal */ }
    },

    openLesson: async (concept) => {
      set({ lessonLoading: concept ?? "", lessonError: null, offerSwitch: null });
      if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
      try {
        const r = await api.lesson(get().learnerId, concept);
        if (r.status === "path_complete") {
          set({ lessonLoading: null, lesson: null, nextConcept: null });
          toast.success("You've completed your path!", { description: `Every prerequisite for ${r.goal?.name ?? "your goal"} is verified.` });
          return;
        }
        pushTrace(`Teach · ${r.concept.name}`, r.trace);
        set({ lesson: r, lessonLoading: null, persona: r.persona, depth: r.depth });
        if (r.lesson.notice) toast.message("Offline lesson", { description: r.lesson.notice });
      } catch (e) {
        set({ lessonLoading: null, lessonError: errMsg(e) });
      }
    },

    gradeCheck: async (checkId, choice) => {
      const L = get().lesson;
      if (!L) throw new Error("no lesson");
      const r = await api.check(get().learnerId, L.lesson_key, checkId, choice);
      pushTrace(`Check · ${L.concept.name}`, r.trace);
      set(s => ({
        plan: r.plan, checkPassed: r.correct ? { ...s.checkPassed, [L.concept.id]: true } : s.checkPassed,
        nextConcept: r.next_concept ? { id: r.next_concept, name: r.next_name ?? r.next_concept } : null,
        offerSwitch: r.offer_persona_switch ? r.alternate_personas : null,
      }));
      if (r.correct) toast.success(`${L.concept.name} → ${r.concept_level}`, { description: "Your map was updated and the path replanned." });
      void get().refreshPlan();
      return r;
    },

    ask: async (question) => {
      if (get().chatBusy) return;
      say({ role: "user", text: question });
      const pid = say({ role: "tutor", pending: true });
      set({ chatBusy: true });
      try {
        const cid = get().lesson?.concept.id ?? null;
        const r = await api.followup(get().learnerId, cid, question);
        pushTrace(r.kind === "why" ? "Why is this in my path? (graph)" : "Follow-up (P4)", r.trace);
        patchMsg(pid, { pending: false, blocks: r.blocks, kind: r.kind, sources: r.sources });
      } catch (e) {
        patchMsg(pid, { pending: false, error: true, text: errMsg(e) });
      } finally { set({ chatBusy: false }); }
    },

    explain: async (mode, label) => {
      if (get().chatBusy) return;
      say({ role: "user", text: label });
      const pid = say({ role: "tutor", pending: true });
      set({ chatBusy: true });
      try {
        const r = await api.explain(get().learnerId, get().lesson?.concept.id ?? null, mode);
        pushTrace(`Explain differently · ${mode} (P5)`, r.trace);
        patchMsg(pid, { pending: false, blocks: r.blocks, kind: "explain" });
      } catch (e) {
        patchMsg(pid, { pending: false, error: true, text: errMsg(e) });
      } finally { set({ chatBusy: false }); }
    },

    teachBack: async (answer) => {
      const L = get().lesson!;
      const r = await api.teachback(get().learnerId, L.concept.id, answer);
      pushTrace(`Teach-back · ${L.concept.name}`, r.trace);
      set({ plan: r.plan });
      void get().refreshPlan();
      return r;
    },

    switchPersona: async (id) => {
      try {
        await api.persona(get().learnerId, id);
        set({ offerSwitch: null });
        await get().refreshPlan();
        toast.success("Tutor switched", { description: "Reloading this lesson in the new voice." });
        void get().openLesson(get().lesson?.concept.id);
      } catch (e) { toast.error(errMsg(e)); }
    },

    setDepth: async (d) => {
      try {
        await api.depth(get().learnerId, d);
        set({ depth: d });
        void get().openLesson(get().lesson?.concept.id);
      } catch (e) { toast.error(errMsg(e)); }
    },

    reset: async () => {
      const id = get().learnerId;
      try { if (id) await api.reset(id); } catch { /* ignore */ }
      localStorage.removeItem(LEARNER_KEY);
      set({ learnerId: newLearnerId(), phase: "onboarding", plan: null, lesson: null, chat: [], traces: [], completed: [],
            learner: { concepts: {} }, goal: null, startInfo: null, diagnostic: [], checkPassed: {}, nextConcept: null, offerSwitch: null });
    },
  };
});
