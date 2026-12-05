import type {
  BlocksRes, CheckRes, ConceptLite, Dashboard, DiagRes, Health, LessonRes, Persona, PlanRes, Profile, StartRes,
  TeachBackRes, WhyRes,
} from "./types";

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function call<T>(url: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  let r: Response;
  try {
    r = await fetch(url, {
      method: body === undefined ? "GET" : "POST",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
      cache: "no-store",
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ApiError(0, "Can't reach the tutor service. Is the backend running?");
  }
  if (!r.ok) {
    let detail = `${r.status}`;
    try { const j = await r.json(); detail = typeof j.detail === "string" ? j.detail : JSON.stringify(j.detail ?? j); } catch { /* not json */ }
    throw new ApiError(r.status, detail);
  }
  return r.json() as Promise<T>;
}

export const api = {
  health: (signal?: AbortSignal) => call<Health>("/api/health", undefined, signal),
  concepts: () => call<{ concepts: ConceptLite[]; goals: ConceptLite[] }>("/api/concepts"),
  personas: () => call<{ default: string; personas: Persona[] }>("/api/personas"),
  start: (learner_id: string, background: string, goal: string, profile: Profile, persona?: string) =>
    call<StartRes>("/api/start", { learner_id, background, goal, profile, persona }),
  diag: (learner_id: string, question_id: string, choice: number) =>
    call<DiagRes>("/api/diagnostic/answer", { learner_id, question_id, choice }),
  plan: (id: string) => call<PlanRes>(`/api/plan/${encodeURIComponent(id)}`),
  lesson: (learner_id: string, concept_id?: string, signal?: AbortSignal) =>
    call<LessonRes>("/api/lesson", { learner_id, concept_id }, signal),
  check: (learner_id: string, lesson_key: string, check_id: string, choice: number) =>
    call<CheckRes>("/api/check", { learner_id, lesson_key, check_id, choice }),
  followup: (learner_id: string, concept_id: string | null, question: string) =>
    call<BlocksRes>("/api/followup", { learner_id, concept_id, question }),
  explain: (learner_id: string, concept_id: string | null, mode: string) =>
    call<BlocksRes>("/api/explain", { learner_id, concept_id, mode }),
  why: (id: string, concept: string) => call<WhyRes>(`/api/why/${encodeURIComponent(id)}/${encodeURIComponent(concept)}`),
  teachback: (learner_id: string, concept_id: string, answer: string) =>
    call<TeachBackRes>("/api/teachback", { learner_id, concept_id, answer }),
  persona: (learner_id: string, persona: string) => call<{ persona: string }>("/api/persona", { learner_id, persona }),
  depth: (learner_id: string, depth: string) => call<{ depth: string }>("/api/depth", { learner_id, depth }),
  dashboard: (id: string) => call<Dashboard>(`/api/dashboard/${encodeURIComponent(id)}`),
  reset: (learner_id: string) => call<{ ok: boolean }>("/api/reset", { learner_id }),
};

export const LEARNER_KEY = "ctd-learner";
export const newLearnerId = () => "u-" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
