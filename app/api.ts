import type { Block } from "./data";

export type PlanStep = { concept_id: string; name: string; action: string; status: string; reason: string; is_target: boolean };
export type Plan = { stages: { steps: PlanStep[] }[] };
export type Learner = { concepts: Record<string, { level: string; verified: boolean }> };
export type DiagQ = { id: string; concept_id: string; q: string; options: string[] };
export type GradeResult = { correct: boolean; correct_index: number; feedback?: string };

async function j<T>(url: string, body?: unknown): Promise<T> {
  const r = await fetch(url, body === undefined ? undefined : {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
}

export const api = {
  health: () => j<{ ok: boolean; llm: string }>("/api/health"),
  start: (learner_id: string, background: string) =>
    j<{ status: string; needs_clarification: { phrase: string; candidates: { name: string }[] }[]; diagnostic: DiagQ[]; plan: Plan }>(
      "/api/start", { learner_id, background }),
  diag: (learner_id: string, question_id: string, choice: number) =>
    j<GradeResult>("/api/diagnostic/answer", { learner_id, question_id, choice }),
  plan: (id: string) => j<{ plan: Plan; next_concept: string | null; learner: Learner; completed: string[] }>(`/api/plan/${id}`),
  lesson: (learner_id: string, concept_id?: string) =>
    j<{ status: string; lesson?: { title: string; blocks: Block[]; degraded: boolean }; lesson_key?: string }>(
      "/api/lesson", { learner_id, concept_id }),
  check: (learner_id: string, lesson_key: string, check_id: string, choice: number) =>
    j<GradeResult & { next_concept: string | null }>("/api/check", { learner_id, lesson_key, check_id, choice }),
  followup: (learner_id: string, concept_id: string, question: string) =>
    j<{ blocks: Block[] }>("/api/followup", { learner_id, concept_id, question }),
  why: (learner_id: string, concept_id: string) => j<{ reason: string }>(`/api/why/${learner_id}/${concept_id}`),
  resolve: (q: string) => j<{ concept_id: string | null }>(`/api/resolve?q=${encodeURIComponent(q)}`),
};
