# ConnectTheDots AI: Orchestration

How every Gemini job, tool and renderer fits together. This is the contract between the backend orchestrator (not built yet) and the lesson renderer (built: `app/lesson/`).

**Status legend:** ✅ built · 🟡 designed, not built · ⬜ not started

## 1. Principles

1. **The graph decides what to learn.** `PREREQUISITE_OF` edges alone decide order. Gemini never invents prerequisites.
2. **Retrieval decides which facts are relevant.** Gemini explains from retrieved, dated sources.
3. **Gemini decides how to explain, and it grades.** It returns structured JSON, never free Markdown and never code to execute.
4. **The renderer owns presentation.** Gemini supplies content; our components draw it.
5. **Numbers never come from the LLM.** Matrices, similarities and coordinates come from tools and reach the lesson as `*_ref` ids.
6. **One deterministic orchestrator, not autonomous agents.** A learner action selects a fixed pipeline. Gemini never chooses the next step.

## 2. System map

```
Frontend (Next.js)  ──REST / SSE──►  Orchestrator (FastAPI)  🟡
  LessonRenderer ✅                    ├─ Router: event → pipeline
  Demo.tsx (scripted)                  ├─ Deterministic tools
                                       │    GraphEngine ✅ · Retriever ⬜ · Data tools 🟡 · Validators ✅ · Store ⬜
                                       └─ Gemini jobs J1…J8 🟡 (structured output)
```

| Component | Status | Where |
|---|---|---|
| Concept graph (190 concepts, 478 edges) | ✅ (needs expert review) | `graph/graph.json`, `graph/build_graph.py` |
| Graph engine: plan, replan, LLM context, concept resolution | ✅ (untested on the real graph) | `graph_engine/files/graph_engine.py` |
| Personas (4 tutors, routing) | ✅ definitions only | `personas/` |
| Lesson renderer and validators | ✅ | `app/lesson/` |
| Data tools (attention, embeddings, scaling) | ✅ client-side stand-ins; backend NumPy equivalents 🟡 | `app/lesson/tools.ts` |
| Orchestrator, Gemini calls, retriever, store | ⬜ | n/a |

## 3. Gemini job catalogue

All jobs use Gemini structured output (JSON schema). "Fast" and "Strong" are tiers (a Flash-class and a Pro-class model); the model names are configuration.

| ID | Job | Input | Output | Tier | Deterministic partner |
|---|---|---|---|---|---|
| J1 | Extract knowledge | Learner free text | `{claims:[{phrase, level_claimed}]}` | Fast | `engine.resolve_many` → concept ids; unresolved or ambiguous ones go back to the learner; `LearnerState.from_self_report` |
| J2 | Make diagnostic | Concept ids to verify, question-bank hits | `{questions:[{id, concept_id, q, options?, rubric_ref}]}` | Fast | Curated question bank first; J2 only fills gaps |
| J3 | Grade answer (diagnostic, check, teach-back) | Question, rubric, answer | `{level, confidence, strengths[], misconceptions[], next_action}` | Strong | `LearnerState.with_assessment`, then `engine.plan` again |
| J4 | Write lesson | `LLMContext.to_prompt()`, retrieved chunks, persona prompt, depth, block menu | `Lesson` JSON (section 5) | Strong | `engine.build_llm_context`, retriever, persona block order |
| J5 | Fill visual spec | Visual request (type, concept, tokens) | `flow` or `chart` spec, or template `props` | Fast | Validators; data tools supply numbers |
| J6 | Answer follow-up | Question, concept context (no plan), chunks | Blocks (usually `p`; optionally `math`, `code`, `connect`) | Fast, escalate to Strong | `build_llm_context(concept, learner)` without a plan |
| J7 | Explain differently | Concept, mode, persona | Same as J4, scoped to one step | Strong | Re-runs one step of the persona pattern |
| J8 | Repair | Invalid output plus validator message | Corrected output | Same tier as the failed job | One retry only, then the fallback ladder |

**Not Gemini jobs:** path planning, step reasons (`step.reason`, `engine.explain_why`), concept resolution, mastery state changes, retrieval ranking, all numbers, persistence. "Why is X in my path?" is answered from `explain_why`; J6 only phrases it.

## 4. Pipelines (event → ordered steps)

**P0 Onboard.** Profile form → store. No Gemini.

**P1 Set goal and diagnose**
1. J1 extract → `resolve_many` → `LearnerState.from_self_report`
2. `engine.plan(goal, learner)`: claimed items become `verify` steps
3. J2 diagnostic (question bank first) → learner answers → J3 grade → `with_assessment`
4. `engine.plan(...)` again → roadmap via `plan.to_frontend()`

**P2 Teach a step (core loop)**
1. `engine.build_llm_context(step.concept_id, learner, plan)`
2. Retriever fetches reference chunks for the concept (cache hit skips this)
3. Pick persona (routing in `personas/personas.json`)
4. J4 writes the lesson; blocks stream out one at a time
5. Validate: schema → `validate_concept_refs(ids, ctx.allowed_concept_ids)` → per-block rules (`app/lesson/validate.ts`)
6. For each visual block: data tool produces numbers → J5 fills any spec → validate (J8 once, then fallback)
7. Cache by hash of (concept, depth, persona, anchors); stream to `LessonRenderer`

**P3 Check and feedback.** Multiple choice is graded locally; free text and teach-back go to J3 → `with_assessment` → store the evidence → replan. Two misses in a row: offer a persona switch.

**P4 Follow-up.** J6 with a small context; no replanning.

**P5 Explain differently or switch persona.** J7 re-runs one step. Lesson position and profile are untouched.

**P6 Resume.** Load `LearnerState` and the current concept from the store, replan (cheap, deterministic), continue at P2.

## 5. Lesson contract (what J4 returns)

```jsonc
{
  "concept_id": "self_attention",
  "title": "Understanding self-attention",
  "persona": "rahul_verma",
  "blocks": [ /* text blocks and visual blocks, in teaching order */ ]
}
```

Every block has a discriminator `t` (matches `app/data.ts`). Types live in `app/lesson/schema.ts`.

### Text blocks
`p`, `connect` (known, target, **limit**), `math`, `code`, `levels`, `check`, `path`, `profile`.

### Visual blocks
Every visual needs `id` and `alt` (the alt text becomes the fallback if the visual fails).

| `t` | Renders | Mode | The model supplies | Computed by us |
|---|---|---|---|---|
| `flow` | Architecture or pipeline diagram with an Intuition / Architecture / Math depth toggle, hover highlighting | B (spec) | `nodes[]` (max 8, label ≤ 28 chars, `kind`), `edges[]`, per-depth text | Layered layout, edge routing |
| `equation` | KaTeX equation with step-synced term highlighting | B (spec) | LaTeX using `\htmlClass{t-q}{Q}`, steps naming `t-*` classes | Rendering, highlighting |
| `heatmap` | Token-to-token weight matrix, click a row for its top targets | A (params) | `matrix_ref`, optional `focus` token | Matrix from the attention tool |
| `embedding_scatter` | 2-D embedding map, hover shows nearest neighbours | A | `points_ref`, `groups` | Coordinates from the embedding tool |
| `chart` | Line or bar chart with legend toggles | B (constrained spec) | `chart.kind`, axis labels, and `series_ref` (or inline `series` for non-numeric facts) | Series from a tool, scales, ticks |
| `vector_demo` | Draggable vectors with live dot product, cosine, angle | A | `template: "vector_similarity"`, start vectors | All maths |
| `pipeline` | Stepper: text → tokens → ids → vectors | A | `steps[]` (max 6) with `items` | Animation |
| `illustration` | Flat analogy art | A | `template` from a closed set, `caption` | All drawing |

Closed illustration templates: `attention_spotlight`, `token_to_vector`, `qkv_library`.

### Visual rules (enforced by the validator)
- No generated code and no coordinates. Colours come from `kind` (token, vector, weight, op, loss, focus, known, neutral); the model never writes a hex value.
- `*_ref` ids must resolve to a tool result of the right kind (`matrix`, `points`, `series`).
- Equations: length-limited, only `\htmlClass` allowed, term classes match `t-[a-z0-9-]+`; `\href`, `\url`, `\input`, `\def` and similar are rejected.
- Limits: 8 flow nodes, 12 heatmap tokens, 60 scatter points, 6 steps, 4 chart series.
- A lesson must contain a `connect` block (with its `limit`) and a `check`; otherwise `validateLesson` reports an issue.

## 6. Data tools

Tools compute every number a visual shows. In production they run in the backend (NumPy, or a small real model) and the orchestrator attaches the results to the lesson; `app/lesson/tools.ts` holds browser-side equivalents for the preview and tests.

| Ref kind | Tool | What it computes |
|---|---|---|
| `matrix` | `attentionTool(tokens)` | `softmax(Q·Kᵀ/√d_k)` on toy embeddings with a hand-set `W_Q`. Rows sum to 1. |
| `points` | `embeddingTool(groups)` | Deterministic 2-D cluster layout (illustrative, not a trained embedding) |
| `series` | `scalingTool()` | Mean largest softmax weight vs key dimension, with and without `1/√d_k` scaling |

The preview's toy numbers illustrate the mechanism. They are not outputs of a trained model, and the lesson should not claim otherwise.

## 7. Guardrails (every job)

- **Structured output only:** Gemini JSON-schema mode, Pydantic on the server, `validate.ts` on the client.
- **Concept id whitelist:** `engine.validate_concept_refs`; hallucinated ids are dropped.
- **Verified anchors only** in `connect` blocks; unverified claims are never used as bridges.
- **Mandatory `connect.limit`** and a final `check`.
- **Grounding:** retrieved chunks carry source and date; evolving topics state the date.
- **Fallback ladder:** repair once (J8) → simpler visual → plain `p` card from `alt`. A render error inside one visual is caught by an error boundary and never breaks the lesson.
- **Prompt hygiene:** learner text goes into a delimited data field, never concatenated into instructions.

## 8. Renderer (built)

| File | Role |
|---|---|
| `app/lesson/schema.ts` | Block, lesson and tool-result types; limits |
| `app/lesson/validate.ts` | `validateBlock` / `validateLesson`: resolve refs, enforce limits, degrade invalid visuals to `fallback` |
| `app/lesson/LessonRenderer.tsx` | Registry `t → component`, error boundary, fallback card, streaming-friendly fade-in; KaTeX loaded lazily |
| `app/lesson/visuals/*.tsx` | `Flow`, `Equation`, `Heatmap`, `Scatter`, `Chart`, `VectorDemo`, `Pipeline`, `Illustration` |
| `app/lesson/theme.ts` | `kind → colour` map and categorical palette (matches the design system in `illustrations/ds`) |
| `app/lesson/tools.ts` | Data tools |
| `app/lesson/sampleLesson.ts` | A full 14-block self-attention lesson in the J4 output shape |
| `app/lesson/page.tsx` | Preview route `/lesson`, with a button that breaks visuals on purpose |

Adding a visual: add its type to `schema.ts`, a rule in `validate.ts`, a component in `visuals/`, and one line in the `VISUALS` registry. Give it a test case before using it in lessons.

Libraries: the renderer currently uses KaTeX plus hand-written SVG, so the bundle stays small (`/lesson` is about 12 kB of page code plus shared chunks) and layout is fully under our control. The shortlisted libraries in `illustrations/ds` (React Flow + ELK, D3, ECharts, Vega-Lite, Mafs, Framer Motion) can replace an individual component later without changing the block contract.

## 9. Supporting services (not built)

- **Retriever:** Gemini embeddings + pgvector over a curated corpus; chunks tagged with `concept_id`, source, date and established-vs-evolving. Filter by concept first, then rank by similarity.
- **Store (PostgreSQL):** learner records, assessment evidence (question, answer, feedback, state change), goals, current session, lesson cache. Serialise with `LearnerState.to_dict()` and `from_dict()`.
- **Question bank:** curated questions and rubrics per concept, starting with the Transformers path.
- **Evals:** golden tests per concept (equations, shapes, code runs), prompt regression suite, prerequisite-accuracy and anchor-usage checks.

## 10. Cost and latency

- Prefer graph, bank and cache over a model call.
- Fast tier for J1, J2, J5, J6; Strong tier for J3, J4, J7.
- Pre-generate and cache the demo Transformers lesson so a live demo cannot fail.
- Stream blocks so the first block appears early; log tokens and latency per job id.

## 11. Build order

| # | Step | Status |
|---|---|---|
| 0 | Run the engine's 47 tests against the real `graph.json` and fix findings | ⬜ |
| 1 | FastAPI service exposing plan, context, resolve | ⬜ |
| 2 | Block schemas, registry, fallback card | ✅ (client side; Pydantic mirror ⬜) |
| 3 | Visual renderers: equation, pipeline, heatmap, flow, scatter, chart, vector demo, illustrations | ✅ |
| 4 | J4 plus persona prompts for one concept (self-attention, Rahul) | ⬜ |
| 5 | Retriever and a small corpus for the Transformers path | ⬜ |
| 6 | J1 extract and J2/J3 diagnostics with the question bank | ⬜ |
| 7 | Store, resume, replanning; move the frontend off the 10 hardcoded concepts | ⬜ |
| 8 | Other three personas, routing, switching | ⬜ |
| 9 | Evals and pilot | ⬜ |

## 12. Verification

- **Renderer (done):** `npx tsc --noEmit` is clean; `npm run build` succeeds; the `/lesson` route server-renders all seven SVG visuals and the KaTeX equation; the validator accepts the sample lesson with no issues and degrades eight deliberately bad blocks (unresolved ref, too many nodes, `\href`, bad term class, wrong chart kind, unknown type, non-finite vector, missing nodes) to fallback cards.
- **Not yet done:** interactive behaviour (dragging, hover, depth toggle, step highlighting) has not been exercised in a real browser; do a manual pass on `/lesson`, including on a phone width.
- **Next:** engine tests on the real graph; orchestrator tests with a fake Gemini covering P1 to P6 and each guardrail; contract tests that every persona's output validates; an end-to-end run (onboard → diagnose → plan → lesson → check → replan → resume).

## 13. Open decisions

1. **One database.** The design doc says PostgreSQL + pgvector; the README says Firestore. This document assumes PostgreSQL because it also holds the vectors.
2. **Gemini model tiers.** Which Flash-class and Pro-class models to use.
3. **Renderer libraries.** Keep hand-written SVG or adopt React Flow, D3, ECharts or Vega-Lite per visual, once real lessons show where the SVG falls short.
