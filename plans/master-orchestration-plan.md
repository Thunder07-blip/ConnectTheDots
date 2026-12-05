# ConnectTheDots AI: Master LLM Orchestration Plan

## Context
The learning engine needs Gemini for several different jobs (extract, assess, teach, answer, give feedback), plus a graph engine, retrieval, a renderer and a database. Today only the graph engine (`graph_engine/files/graph_engine.py`), the 190-node graph (`graph/graph.json`), the persona definitions (`personas/`) and a scripted frontend (`app/Demo.tsx`, `app/data.ts`) exist. There is no backend and no Gemini call.

This plan defines **one deterministic orchestrator** that decides which job runs, with which inputs and which validators. It follows the original principles:
- The graph decides what to learn and in what order.
- Retrieval decides which facts are relevant.
- Gemini decides how to explain, and it grades.
- The renderer owns presentation, and Gemini supplies content only.
- Numbers never come from the LLM (`illustrations/planforillustrations.txt`).

Nothing in this plan is built yet. Approving it starts implementation.

## 1. Architecture: one orchestrator, not autonomous agents
A single FastAPI service holds a state machine. The learner's action selects a **pipeline**, which is a fixed list of steps. Each step is either a deterministic tool or one Gemini job with a fixed schema. Gemini never decides what happens next.

```
Frontend (Next.js)  ──REST/SSE──►  Orchestrator (FastAPI)
                                     ├─ Router: event → pipeline
                                     ├─ Deterministic tools
                                     │    GraphEngine · Retriever · NumPy tools · Validators · Store
                                     └─ Gemini jobs J1…J8 (structured output, schema-validated)
```

## 2. Job catalogue (everything the LLM does)

| ID | Job | Input | Output (schema) | Tier | Deterministic partner |
|---|---|---|---|---|---|
| J1 | **Extract knowledge** | Learner free text | `{claims:[{phrase, level_claimed}]}` | Fast | `engine.resolve_many` maps phrases to concept ids; unresolved or ambiguous ones go back to the learner; `LearnerState.from_self_report` |
| J2 | **Make diagnostic** | Concept ids to verify, question-bank hits | `{questions:[{id, concept_id, q, options?, rubric_ref}]}` | Fast | Curated question bank first; J2 fills gaps only |
| J3 | **Grade answer** (diagnostic, check, teach-back) | Question, rubric, learner answer | `{level, confidence, strengths[], misconceptions[], next_action}` | Strong | `LearnerState.with_assessment`, then `engine.plan` again |
| J4 | **Write lesson** | `LLMContext.to_prompt()`, retrieved chunks, persona prompt, depth, block menu | Lesson JSON (blocks), including visual block requests | Strong | `engine.build_llm_context`, `Retriever`, persona block order |
| J5 | **Fill visual spec** | Visual block request (type, concept, tokens) | `flow` / `chart` spec or template `props` | Fast | Validators; NumPy tool computes matrices and coordinates (`*_ref`) |
| J6 | **Answer follow-up** | Question, current concept context (no plan), retrieved chunks | Blocks (usually `p`, optionally `math`/`code`/`connect`) | Fast→Strong | `build_llm_context(concept, learner)` without a plan |
| J7 | **Explain differently** | Concept, requested mode, persona | Same as J4, scoped to one step | Strong | Re-runs one step of the persona pattern |
| J8 | **Repair** | Invalid output plus validator error text | Corrected output | Same tier as the failed job | One retry only, then the fallback ladder |

**Not LLM jobs:** path planning, prerequisite reasons (`step.reason`, `engine.explain_why`), concept resolution, mastery state changes, retrieval ranking, number computation, persistence. "Why is X in my path?" is answered from `explain_why` and J6 only phrases it.

"Fast" and "Strong" are tiers (a Flash-class and a Pro-class Gemini model). The exact model names are config, chosen when we build.

## 3. Pipelines (event → ordered steps)

**P0. Onboard**: `profile form → store`. No LLM.

**P1. Set goal and diagnose**
1. J1 extract → `resolve_many` → `from_self_report`
2. `engine.plan(goal, learner)` (claimed items become `verify` steps)
3. J2 diagnostic (bank first) → learner answers → J3 grade → `with_assessment`
4. `engine.plan(...)` again → roadmap sent as `plan.to_frontend()`

**P2. Teach a step** (the core loop)
1. `engine.build_llm_context(step.concept_id, learner, plan)`
2. Retriever pulls reference chunks for the concept (cache hit → skip)
3. Persona selected (routing table in `personas/personas.json`)
4. J4 writes the lesson (blocks stream out one at a time)
5. Validators: schema, then `validate_concept_refs(ids, ctx.allowed_concept_ids)`, then per-block rules
6. For each visual block: NumPy tool → data, J5 → spec, validate (J8 retry once, then fallback)
7. Cache by hash of (concept, depth, persona, anchors) and send to renderer

**P3. Check and feedback**: `check` answered → (multiple choice graded locally; free text/teach-back via J3) → `with_assessment` → store evidence → replan → if two misses, offer a persona switch.

**P4. Follow-up**: J6 with a small context, no replanning.

**P5. Explain differently / switch persona**: J7 re-runs one step; position and profile are untouched.

**P6. Resume**: load `LearnerState` and the current concept from the store, replan (cheap, deterministic), continue at P2.

## 4. Guardrails (applied to every job)
- **Structured output only**: Gemini JSON schema mode, with Pydantic on the server and Zod on the client.
- **Concept id whitelist**: `engine.validate_concept_refs` against `allowed_concept_ids`; hallucinated ids are dropped.
- **Number provenance**: attention weights, similarities and coordinates exist only as `matrix_ref` / `points_ref` resolved by tools.
- **Verified anchors only** in `connect` blocks; unverified claims never used as bridges.
- **Mandatory `connect.limit`** and a final `check`; a lesson missing either fails validation.
- **Grounding**: retrieved chunks carry source and date; evolving topics cite the date. Search grounding is optional later.
- **Fallback ladder**: repair once → simpler block type → plain `p` card. Never show a raw error.
- **Prompt hygiene**: learner text goes in a delimited data field, never merged into instructions.

## 5. Lesson renderer contract (from `planforillustrations.txt`)
- Block registry keyed by `type`: existing `p, connect, levels, math, code, check, path, profile` plus `flow` (React Flow + ELK), `equation` (KaTeX with step highlights), `heatmap` (D3), `embedding_scatter` (ECharts), `chart` (Vega-Lite), `vector_demo` and `pipeline` (Mafs, Framer Motion).
- Mode A (parameters) and B (declarative spec) only; no LLM-generated code.
- `kind` values map to design-system colours so Gemini never picks hex codes.
- Client Zod validation downgrades an invalid block instead of erroring.
- Lazy-load heavy renderers; stream blocks so the lesson appears progressively.
- Start with six block types; add more only when each has a schema, a renderer and a test.

## 6. Supporting services
- **Retriever**: Gemini embeddings + pgvector over a curated corpus (chunks tagged by `concept_id`, source, date, established vs evolving). Filter by concept id first, then rank by similarity.
- **Store (PostgreSQL)**: learner records, assessment evidence (question, answer, feedback, state change), goals, current session, lesson cache. The engine's `LearnerState.to_dict()/from_dict()` is the serialisation format.
- **Question bank**: curated questions and rubrics per concept, starting with the Transformers path.
- **Evals**: golden tests per concept (equations, shapes, code run), prompt regression suite, checks on prerequisite accuracy and anchor usage.

## 7. Efficiency
- Prefer the graph, bank and cache over a model call. Use the Fast tier for J1, J2, J5 and J6; the Strong tier for J3, J4 and J7.
- Pre-generate and cache the demo Transformers lesson so a live demo cannot fail.
- Per-request budget: planning and context are milliseconds; the lesson streams, so the first block should land quickly.
- Log tokens and latency per job id.

## 8. Build order (matches the original vertical-slice plan)

| # | Step | Reuses |
|---|---|---|
| 0 | Run the engine and its 47 tests against the real `graph.json`; fix findings | `graph_engine/files/test_graph_engine.py` (`GRAPH_JSON`) |
| 1 | FastAPI service exposing plan, context, resolve | `GraphEngine`, `plan.to_frontend()` |
| 2 | Block schemas (Pydantic and Zod), registry, fallback card | `app/data.ts` `Block` type |
| 3 | J4 + persona prompts, one concept (self-attention), Rahul only | `personas/rahul_verma.md` |
| 4 | Retriever and a small corpus for the Transformers path | n/a |
| 5 | J1 extract + J2/J3 diagnostics with the question bank | `engine.resolve_many`, `with_assessment` |
| 6 | Visual blocks: KaTeX, pipeline, heatmap first; flow and chart later | `illustrations/ds/demos/` |
| 7 | Store, resume, replanning loop; frontend moved off the 10 hardcoded concepts | `LearnerState` |
| 8 | Other three personas, routing, switching | `personas/personas.json` |
| 9 | Evals and pilot | n/a |

## 9. Verification
- Engine: `GRAPH_JSON=graph/graph.json pytest -q graph_engine/files/test_graph_engine.py`.
- Orchestrator unit tests with a **fake Gemini** returning canned JSON: pipelines P1 to P6, each guardrail (bad concept id, missing `connect.limit`, invalid visual spec triggers repair then fallback).
- Contract tests: every persona's output validates against the block schema.
- Golden lesson: generate self-attention once; check the equation, shapes and code run against the NumPy tool.
- End to end: onboarding → diagnostic → plan → lesson → check → replan → resume, in the real UI, including the failure-fallback path.

## 10. Open decisions to settle before building
1. **One database.** The design doc says PostgreSQL + pgvector; the README says Firestore. This plan assumes PostgreSQL (Cloud SQL) because it also holds vectors.
2. **Two Gemini tiers.** Which Flash-class and Pro-class models to use is config, decided at build time.
3. **First slice.** Self-attention with Rahul only, then expand.
