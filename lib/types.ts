import type { LessonBlock, ToolResults } from "@/app/lesson/schema";

export type TraceStep = {
  kind: "graph" | "tool" | "llm" | "validate" | "cache" | "store" | "retrieve";
  name: string;
  ms: number;
  ok: boolean;
  model?: string;
  provider?: string;
  tier?: string;
  error?: string;
  attempts?: number;
  tokens_in?: number;
  tokens_out?: number;
  [k: string]: unknown;
};

export type PlanStep = {
  concept_id: string; name: string; domain: string; difficulty: number; definition: string;
  action: "learn" | "reinforce" | "verify"; status: string; index: number; stage: number; reason: string;
  is_target: boolean; requires_in_path: string[]; requires_known: string[]; unlocks: string[];
};
export type GraphNode = { id: string; name: string; domain: string; difficulty: number; state: string; role: string; step_index?: number };
export type GraphEdge = { source: string; target: string; relation_type: string };
export type Plan = {
  status: string; targets: string[];
  summary: { required_steps: number; known: number; implied: number; verification_steps: number };
  flags: string[]; warnings: string[];
  stages: { index: number; title: string; steps: PlanStep[] }[];
  graph: { nodes: GraphNode[]; edges: GraphEdge[] };
  next_topics: string[];
};

export type Persona = { id: string; name: string; tagline: string; style: string; role?: string; best_for?: string; emphasis?: string[] };
export type ConceptLite = { id: string; name: string; domain: string; difficulty: number };
export type LearnerConcept = { level: string; confidence: number; verified: boolean; verified_at: string | null };
export type Learner = { concepts: Record<string, LearnerConcept> };

export type DiagQ = { id: string; concept_id: string; concept_name: string; q: string; options: string[]; source: string };

export type Profile = {
  field_of_study?: string;
  preferred_depth?: Depth;
  math_level?: Level;
  programming_level?: Level;
  learning_preference?: "visual" | "reading" | "hands_on";
};
export type Depth = "intuition" | "concept" | "architecture" | "mathematics" | "implementation" | "research";
export type Level = "beginner" | "intermediate" | "advanced";

export type StartRes = {
  status: "ok" | "goal_unresolved";
  goal: { id: string; name: string };
  claims: { id: string; name: string }[];
  needs_clarification: { phrase: string; status: string; candidates: { id: string; name: string }[] }[];
  diagnostic: DiagQ[];
  persona: Persona; depth: Depth; plan: Plan; trace: TraceStep[];
  candidates?: { id: string; name: string }[];
};

export type PlanRes = {
  plan: Plan; next_concept: string | null; next_name: string | null; current: string | null; completed: string[];
  persona: Persona; depth: Depth; goal: { id: string; name: string }; learner: Learner; pending: DiagQ[];
  profile: Profile; llm: string; trace: TraceStep[];
};

export type Lesson = {
  concept_id: string; title: string; persona: string; blocks: LessonBlock[]; tool_results: ToolResults;
  degraded: boolean; source: string; notice?: string; sources?: { source: string; date: string; status: string }[];
  visual_issues?: string[];
};
export type LessonRes = {
  status: "ok" | "path_complete"; lesson: Lesson; lesson_key: string;
  concept: { id: string; name: string; definition: string; difficulty: number; reason: string; index: number | null; of: number };
  persona: Persona; depth: Depth; trace: TraceStep[]; goal?: { id: string; name: string };
};

export type GradeRes = { correct: boolean; correct_index: number; feedback?: string; concept_level?: string };
export type CheckRes = GradeRes & {
  offer_persona_switch: boolean; alternate_personas: Persona[]; next_concept: string | null; next_name: string | null;
  plan: Plan; trace: TraceStep[];
};
export type DiagRes = GradeRes & { remaining: number; plan: Plan; trace: TraceStep[] };
export type BlocksRes = { blocks: LessonBlock[]; sources?: { source: string; date: string }[]; source?: string; kind?: string; trace: TraceStep[]; chain_names?: string[] };
export type TeachBackRes = {
  level: "not_introduced" | "emerging" | "understood" | "demonstrated"; confidence: number; strengths: string[];
  misconceptions: string[]; feedback: string; next_action: string; plan: Plan; trace: TraceStep[];
};
export type WhyRes = { concept_id: string; name: string; reason: string; chain: string[]; chain_names: string[]; trace: TraceStep[] };

export type Dashboard = {
  goal: { id: string; name: string };
  counts: { demonstrated: number; understood: number; needs_revision: number; unverified_claims: number; remaining: number };
  progress: number; known_in_scope: number; total_in_scope: number;
  mastery: { id: string; name: string; level: string; verified: boolean; confidence: number; domain: string }[];
  misconceptions: { concept_id: string; name: string; text: string; at: string }[];
  activity: { kind: string; concept_id: string; name: string; correct?: boolean; level?: string; at: string }[];
  next: { id: string; name: string; reason: string } | null;
  next_topics: { id: string; name: string }[];
  persona: Persona; depth: Depth; plan: Plan; trace: TraceStep[];
};

export type Health = { ok: boolean; llm: string; concepts: number; edges: number; chunks: number; models?: { strong: string; fast: string } };
