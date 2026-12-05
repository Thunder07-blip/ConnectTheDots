# ConnectTheDots Graph Engine: Technical Documentation

*For coding agents and engineers. Describes `graph_engine.py` (one file, Python standard library only; developed and tested on Python 3.12). Read it together with `GRAPH_DOCUMENTATION.md`, which describes the graph data this engine consumes.*

## 1. What the engine is

The graph engine answers one question: **what must this learner learn, in what order, and which graph facts may the LLM rely on?**

| It does | It does not |
| --- | --- |
| Load and validate `graph.json` | Generate explanations (Gemini does) |
| Resolve free text (names, typos, aliases) to concept ids | Retrieve documents (vector search / web search) |
| Compare a learner's mastery with the prerequisite closure of a target | Store anything (PostgreSQL does) |
| Produce an ordered, staged learning path | Assess answers or decide mastery levels (assessment engine) |
| Build a small, token-budgeted context block for the LLM | Render lessons (frontend does) |

Properties to rely on:

- **Pure and deterministic.** Same graph + learner + target + options gives identical output. The only clock use is the staleness check, and the clock is injectable (`PlanOptions.now`).
- **Read-only after construction.** One `GraphEngine` can be shared across requests and threads. `LearnerState` is immutable; every update returns a new object.
- **Only `PREREQUISITE_OF` decides order.** `PART_OF`, `EXTENDS`, `USED_IN`, `ALTERNATIVE_TO` only supply hooks (analogy, context, comparison).
- **The LLM personalises how a step is explained, never which prerequisites exist.**

## 2. Two outputs for two audiences

|  | `LearningPlan` | `LLMContext` |
| --- | --- | --- |
| Purpose | The canonical, complete chain | A small window around ONE concept |
| Consumer | Frontend roadmap, persistence, backend logic | Gemini prompt |
| Size | Whole required path (never truncated) | Token-budgeted (default 1200 estimated tokens) |
| Built by | `engine.plan(...)` | `engine.build_llm_context(...)` |
| Needs a plan? | Is the plan | No. Follow-up questions inside a lesson can skip planning |

Do not send the whole plan to the LLM, and do not show the LLM context to the learner.

## 3. Quick start

```python
from graph_engine import GraphEngine, LearnerState, Mastery, PlanOptions

engine = GraphEngine.from_json('graph.json')       # strict=True: raises on invalid graph
learner = (LearnerState()
           .with_assessment('embeddings', Mastery.UNDERSTOOD)   # verified by a quiz
           .with_self_report(['softmax']))                      # claimed only
plan = engine.plan('transformer_architecture', learner)
ui = plan.to_frontend()                                         # JSON-safe dict for the UI
step = plan.next_step()
ctx = engine.build_llm_context(step.concept_id, learner, plan=plan)
prompt_block = ctx.to_prompt()                                  # paste into the Gemini prompt
```

CLI demo: `python graph_engine.py graph.json --target transformers --known embeddings,softmax --verified --llm query_key_value` (`--verified` treats `--known` as assessed; without it they are self-reported).

## 4. Loading and validation

Constructors: `GraphEngine.from_json(path, strict=True, aliases=None)` and `GraphEngine.from_dict(data, strict=True, aliases=None)`. A missing file or invalid JSON raises `GraphError`.

**Accepted input:** a mapping with `nodes` (list) and `edges` (list; `links` is accepted as a fallback key). Node: `id` (required string), `name`, `domain`, `difficulty`, `definition`. Edge: `source`, `target`, and the relation read from `relation_type`, else `relation`, else `key`. Relations: `PREREQUISITE_OF`, `PART_OF`, `EXTENDS`, `ALTERNATIVE_TO`, `USED_IN`.

| Severity | Condition | Behaviour |
| --- | --- | --- |
| **Fatal** (always raises `GraphValidationError`, even with `strict=False`) | Input is not an object; no `nodes` list or it is empty; `edges` is not a list; no valid nodes; **cycle in `PREREQUISITE_OF`** | Engine is not built |
| **Error** (item skipped; raises only if `strict=True`) | Node without string id; duplicate node id; edge not an object; unknown relation; edge references an unknown node; self-loop | Reported in `engine.report.errors` |
| **Warning** (never raises) | Difficulty not an int in 1..5 (numeric values are rounded and clamped, otherwise 3); missing name/domain/definition (defaults: name=id, domain `Unknown`, definition empty); duplicate edge (ignored); cycle in `PART_OF` or `EXTENDS`; `EXTENDS` base is not a prerequisite ancestor; difficulty drops by more than 1 along a prerequisite edge; isolated nodes | Reported in `engine.report.warnings` |

Weak connectivity is not checked, only isolated nodes. After loading, read `engine.report` (`.errors`, `.warnings`, `.ok`, `.summary()`). Use `strict=False` to load a curated graph with minor errors and inspect them; the skipped items are simply absent.

**Precomputed at load time:** sorted adjacency per relation; a deterministic topological order of the prerequisite DAG (ties broken by id); the full ancestor set of every concept (`frozenset`); depth; and a name-resolution index. Ancestors are computed eagerly, which costs memory proportional to the sum of ancestor-set sizes (a 3000-node random graph is fine).

## 5. Learner model

The learner state is a separate layer keyed by the same concept ids. It is never stored in `graph.json`.

**`Mastery`** (IntEnum): `NOT_INTRODUCED=0`, `EMERGING=1`, `UNDERSTOOD=2`, `DEMONSTRATED=3`. `Mastery.parse` accepts ints 0 to 3 and strings (case-insensitive): `not_introduced/unknown/none/new`, `emerging/partial/learning`, `understood/verified`, `demonstrated/strong/mastered`. Anything else raises `ValueError`.

**`ConceptState`**: `level`, `confidence` (clipped to 0..1, NaN becomes 0), `verified` (True only when backed by an assessment), `verified_at` (datetime or ISO string; naive datetimes are treated as UTC).

**`LearnerState`** (frozen): `concepts` (id to `ConceptState`) and `parse_issues`.

| Method | Behaviour |
| --- | --- |
| `from_self_report(ids, level=UNDERSTOOD, confidence=0.5)` | What the LLM extraction step produces: claims, unverified |
| `with_self_report(ids, level, confidence)` | Adds unverified claims. **Never overwrites an assessed record** |
| `with_assessment(id, level, confidence=1.0, at=None)` | Records evidence as verified; latest evidence wins; `at` defaults to now (UTC) |
| `without(ids)` | Removes records |
| `from_dict(data, lenient=True)` | Parses a stored profile (see below) |
| `to_dict()` | Serialises records |

`from_dict` input: uses `data['concepts']` if that key exists, otherwise the whole mapping is the concept map. Each value is either a bare level or a mapping with `level`, `confidence`, `verified`, `source`, `verified_at`. A record is **verified only if `verified` is true or `source` is `assessed`, `verified` or `evidence`. The default is unverified.** Invalid entries are skipped and listed in `parse_issues` (with `lenient=False` they raise instead).

`engine.sanitize_learner(x)` accepts `None`, a mapping or a `LearnerState` (anything else raises `TypeError`), drops concept ids that are not in the graph (typical LLM hallucinations) and returns `(state, issues)`. `plan()` and `build_llm_context()` call it automatically; `plan()` puts the issues in `plan.warnings`.

## 6. Status model

For every plan the engine assigns each concept one `Status`. Rules are evaluated in this order for a concept with record `r` and threshold `T` (`known_threshold` for ordinary concepts, `goal_level` for targets):

1. No record, or level 0: **UNKNOWN**
2. Level below `T`: **PARTIAL**
3. `min_confidence` set and confidence below it: **PARTIAL**
4. Not verified and `trust_self_report` is False: **CLAIMED**
5. `stale_after_days` set, record verified, `verified_at` present and older than that: **STALE**
6. Otherwise: **KNOWN**

A verified record without `verified_at`, and a trusted self-report, are never stale.

**IMPLIED** (only when `implied_policy='skip'`): a concept with no record at all that is an ancestor of any KNOWN concept. Rationale: if the learner verified `embeddings`, its prerequisites (`mlp`, `neuron`, ...) are assumed. An explicit record, even level 0, prevents implication, so a failed assessment is respected.

| Status | Meaning | Path action | Scheduled? |
| --- | --- | --- | --- |
| KNOWN | Verified (or trusted) at or above threshold | none | No (becomes a bridge anchor) |
| IMPLIED | Assumed from verified descendants | `verify` only if it is a target | No, unless it is a target |
| STALE | Verified too long ago | `verify` | Yes, not expanded |
| CLAIMED | Self-reported only | `verify` | Yes, not expanded |
| PARTIAL | Some understanding | `reinforce` | Yes, expanded |
| UNKNOWN | Nothing | `learn` | Yes, expanded |

## 7. Planning algorithm

`engine.plan(target, learner=None, options=None)` where `target` is an id, a name, or a list of them.

1. **Resolve targets.** An exact id is used as is; otherwise `resolve()` is tried and an unambiguous match is accepted with a warning (`interpreted 'x' as 'y'`). Unresolvable input raises `UnknownConceptError` with `.suggestions`. Duplicates are removed, order kept. An empty list raises `ValueError`.
2. **Sanitise the learner** (section 5).
3. **Compute statuses** for all concepts (section 6). Targets use `goal_level`. A target that was IMPLIED stays IMPLIED, so it becomes a quick verification and is never silently treated as done.
4. **Collect the path** with an iterative depth-first post-order from each target, in the given target order:
   - A concept is included unless it is KNOWN, or IMPLIED and not a target.
   - Children (direct prerequisites) are only visited below UNKNOWN or PARTIAL concepts. CLAIMED, STALE and implied targets are included but **not expanded** (optimistic planning).
   - Children are visited by `(difficulty, id)`, so easier branches come first and each prerequisite is placed just before what needs it.
5. **Enforce topology.** A stable fix-up guarantees prerequisites precede dependents even when an unexpanded verify-only target depends on another target. A valid order passes through unchanged.
6. **Set plan status:** empty path gives `target_known`; if every scheduled concept is a target in CLAIMED/STALE/IMPLIED state gives `verify_target_first` (and `contingency_path` is computed by re-running the collection with those targets forced to UNKNOWN); otherwise `ok`.
7. **Build steps** (`PathStep`), **stages** (chunks of `stage_size`), scope lists, flags, enrichment and next topics (section 9).

**Replanning is the update mechanism.** The plan is stateless. After a verification or assessment, call `with_assessment(...)` and `plan(...)` again. A passed verification makes the step disappear; a failed one (`NOT_INTRODUCED` or `EMERGING`) makes the concept UNKNOWN or PARTIAL, so its prerequisites are expanded on the next plan.

### Guarantees (enforced by the tests for every plan)

1. Step ids are unique, and every direct prerequisite that is in the path comes before its dependent.
2. Stages concatenated equal the path; step indexes are 1..n.
3. No KNOWN concept is scheduled; an IMPLIED concept is scheduled only as a target.
4. The path is a subset of the targets' prerequisite closure.
5. For every step whose action is not `verify`, each direct prerequisite is either earlier in the path or KNOWN/IMPLIED.
6. Enrichment never overlaps the required path.
7. `to_dict()` and `to_frontend()` are JSON-serialisable; output is deterministic.

## 8. `PlanOptions`

| Field | Default | Meaning |
| --- | --- | --- |
| `known_threshold` | `UNDERSTOOD` | Level at which a prerequisite counts as known |
| `goal_level` | `UNDERSTOOD` | Level at which a target counts as done; `DEMONSTRATED` gives a deepening plan |
| `trust_self_report` | `False` | Treat unverified claims as known |
| `min_confidence` | `0.0` | Known-level records below this become PARTIAL |
| `stale_after_days` | `None` | Verified evidence older than this is re-verified |
| `implied_policy` | `'skip'` | `'skip'`: ancestors of verified knowledge are assumed. `'ignore'`: never assumed; they are taught if the target reaches them through another route |
| `min_steps` | `3` | Path shorter than this gets the `short_path` flag and enrichment (`0` disables) |
| `max_enrichment` | `4` | Cap on optional enrichment items |
| `long_path_threshold` | `15` | Path longer than this gets the `long_path` flag |
| `stage_size` | `5` | Steps per roadmap stage |
| `max_next_topics` | `5` | Cap on next topics |
| `now` | `None` | Injectable clock (naive treated as UTC) |

Levels may be given as `Mastery`, int or string. Invalid values (`implied_policy` other than the two, `stage_size < 1`, thresholds below `EMERGING`, negative counts or days) raise `ValueError`.

## 9. Plan output

**`LearningPlan`** fields: `status`, `targets`, `steps`, `stages`, `enrichment`, `known_in_scope`, `implied_in_scope`, `next_topics`, `contingency_path`, `flags`, `warnings`, `depth_layers`. Helpers: `path_ids`, `step(id)`, `next_step(completed=())`, `to_dict()`, `to_frontend()`.

**`PathStep`**: `concept_id`, `name`, `domain`, `difficulty`, `definition`, `action` (`learn`/`reinforce`/`verify`), `status`, `index` (1-based), `stage`, `reason` (deterministic text), `is_target`, `requires_in_path` (earlier prerequisites in the path), `requires_known` (direct prerequisites the learner has: bridge anchors), `unlocks` (direct dependents in the path).

**Plan status**

| Status | When | Path content |
| --- | --- | --- |
| `ok` | Normal | Required steps |
| `target_known` | Every target is KNOWN | Empty; `next_topics` says what to learn next |
| `verify_target_first` | Only targets remain and all are claimed, stale or implied | The verify step(s); `contingency_path` holds the path needed if verification fails |

**Flags**

| Flag | Set when |
| --- | --- |
| `contains_verification_steps` | Any step has action `verify` |
| `has_unverified_claims` | The learner has any record at or above `known_threshold` that is not verified |
| `short_path` | Status `ok` and fewer than `min_steps` steps |
| `long_path` | Status `ok` and more than `long_path_threshold` steps |
| `cold_start` | Status `ok` and no known or implied concept in scope and no step has a known prerequisite |

**Scope lists.** `known_in_scope`: KNOWN concepts in the targets' closure (topological order). `implied_in_scope`: IMPLIED concepts in the closure that are not in the path.

**Enrichment** (only when status is `ok` and `short_path` is set; always optional, never prerequisites). Roles, in priority order: `anchor_refresh` (known direct prerequisites of a target), `context` (concepts the target `EXTENDS`, is `PART_OF`, or is `USED_IN`), `comparison` (`ALTERNATIVE_TO`, checked in both directions because that relation is stored once per pair). Items are capped by `max_enrichment`, exclude the path and targets, and are sorted by `(difficulty, id)` within a role.

**Next topics** (computed for every status): dependents of the targets that are not themselves targets or KNOWN and have at most one unsatisfied prerequisite once the plan is done; sorted by `(missing count, difficulty, id)`.

**`depth_layers`** is always `intuition, concept, architecture, mathematics, implementation`. A short concept chain is not a short lesson: each concept is taught through these layers.

**`to_frontend()`** returns: `status`, `targets`, `summary` (`required_steps`, `known`, `implied`, `verification_steps`), `flags`, `warnings`, `stages` (each with `index`, `title` such as `Stage 2: A -> B`, and its full `steps`), `graph` (`nodes` and `edges` for React Flow), `enrichment`, `next_topics`, `contingency_path`, `depth_layers`. Graph nodes carry `id`, `name`, `domain`, `difficulty`, `state` (`to_learn`, `to_reinforce`, `to_verify`, `known`, `implied`), `role` (`target`, `step`, `anchor`), `step_index` (null for non-steps). Edges are the `PREREQUISITE_OF` edges among those nodes.

Example (target `transformers`, learner verified `embeddings` and `softmax`, sample graph): 16 steps starting with Positional Encoding, Matrices, Vectors, Dot Product, then Encoder Decoder through Self Attention, Multi Head Attention, and ending with Transformer Architecture; flags `['long_path']`; next topics `['pretraining']`. Softmax and Embeddings are absent because they are KNOWN.

## 10. How edge cases are handled

| Case | Behaviour |
| --- | --- |
| Chain too small (root topic, or all prerequisites known) | Path is kept honest (no invented prerequisites). Flag `short_path`; optional enrichment; next topics; lesson depth comes from `depth_layers` |
| Chain very long | Never truncated. Flag `long_path`; split into stages; the LLM only ever sees one concept's window |
| Target already known | `target_known`, empty path, next topics |
| Learner claims the target | `verify_target_first` plus `contingency_path` |
| Learner knows a descendant of the target | Target is IMPLIED, so it becomes a quick verify, not silently done |
| Self-reported prerequisites | Verify steps, not expanded; never used as LLM anchors; flagged as unverified claims |
| Verification fails | Record the assessment, replan: prerequisites are expanded |
| Partial understanding | `reinforce`, expanded |
| Old evidence | `stale_after_days` makes it `verify` |
| Multiple targets | One path, shared prerequisites scheduled once, topology enforced |
| Unknown or ambiguous target | `UnknownConceptError` with suggestions (ask the user to pick) |
| Hallucinated ids in learner data | Dropped, warning in `plan.warnings` |
| No verified knowledge near a concept | `cold_start`; LLM guardrail says to start from everyday intuition |
| Cyclic or malformed graph | Fatal or reported at load time (section 4) |

## 11. LLM context

`engine.build_llm_context(concept_id, learner=None, plan=None, options=None, *, token_budget=1200, lookahead=3, max_anchors=5, max_hooks=6)` returns an `LLMContext`. `token_budget` below 100 raises `ValueError`. With a plan it also carries the goal, progress and upcoming steps; without one it is a follow-up context for a single concept (no re-planning needed).

Fields: `task` (`teach_step` or `concept_followup`), `target`, `current` (`id`, `name`, `definition`, `difficulty`, `action`, `reason`), `progress` (`step`, `of`), `cold_start`, `anchors`, `missing_prerequisites`, `unverified_claims`, `hooks`, `upcoming`, `guardrails`, `allowed_concept_ids`, `truncated`, `over_budget`, `estimated_tokens`. Methods: `to_prompt()` (text block) and `to_dict()`.

- **`current.action`**: the plan step's action if the concept is a step; otherwise `deepen` if the learner already knows it, else `learn`/`reinforce`/`verify` from its status.
- **Anchors** are the learner's nearest **verified** knowledge. The engine walks up prerequisite edges to distance 3 (it keeps searching below non-known nodes only), then adds KNOWN related concepts (non-prerequisite hooks). Sorted by distance, then higher level, then id. The link text is `direct prerequisite`, `prerequisite N steps back`, or the relation name. `cold_start` is true when no anchor exists.
- **`missing_prerequisites`**: direct prerequisites that are not KNOWN or IMPLIED, with their status (the LLM must not assume them).
- **`unverified_claims`**: up to 5 CLAIMED or STALE concepts among the ancestors and related concepts.
- **Hooks** (never prerequisites), with roles: `builds_on` (EXTENDS out), `specialized_by` (EXTENDS in), `uses` (USED\_IN in), `part_of`, `used_in`, `has_part`, `alternative` (both directions). Sorted known first, then role order, difficulty, id; each carries `learner_knows`.
- **Upcoming**: the next `lookahead` plan steps with their reasons; without a plan, the concept's dependents.
- **Guardrails**: always three (use only allowed ids and never invent relations; treat unverified claims as unknown; connect to verified anchors and say where each analogy stops). Added when relevant: cold start (everyday intuition), `verify` (open with a diagnostic question), `reinforce` (brief recap first), `deepen` (go deeper).
- **Budget trimming**: the estimate is about 4 characters per token on the rendered prompt. The engine tries five levels until it fits: full; no hook definitions; fewer anchors/hooks/upcoming; no hooks and one upcoming (reasons dropped); no upcoming. `truncated` is true after level 1; `over_budget` is true if even the smallest level exceeds the budget (it still returns, honestly flagged). The current concept's definition and the guardrails are never dropped.
- **`allowed_concept_ids`**: the current concept, targets, and every id mentioned in the context.

**Validating LLM output:** `engine.validate_concept_refs(ids, allowed=ctx.allowed_concept_ids)` returns `(valid, invalid)`. With `allowed`, real but out-of-scope ids are also rejected.

## 12. Other public API

| Method | Purpose |
| --- | --- |
| `resolve(text)` | Returns `Resolution(query, status, concept_id, candidates)`; never raises. Status: `exact`, `fuzzy`, `ambiguous`, `unknown` |
| `resolve_many(texts)` | List of resolutions |
| `explain_why(prerequisite, target)` | Shortest `PREREQUISITE_OF` chain, or `None` (answers why do I need X) |
| `related(id)` | Role-labelled non-prerequisite neighbours |
| `direct_prerequisites(id)`, `dependents(id)`, `ancestors(id)` | Graph queries (`ancestors` is a frozenset) |
| `topological_order()`, `is_root(id)`, `node(id)` | Utilities (`node` raises `UnknownConceptError`) |
| `len(engine)`, `id in engine`, `engine.num_edges`, `engine.report` | Introspection |

**Resolution algorithm.** Keys are lower-cased with non-alphanumerics turned into spaces, built from ids and names. Built-in aliases (for example `qkv`, `transformers`, `attention`, `backprop`) apply only if their target id exists and never override a real id or name; user aliases passed to the constructor override built-ins (collisions with real names are ignored with a warning). A key hit on one concept is `exact`; on several it is `ambiguous`. Otherwise candidates are scored with string similarity plus a token-subset boost, those scoring at least 0.6 are kept (max 5), and the top one is accepted as `fuzzy` only if it scores at least 0.85 and leads the second by at least 0.08; otherwise `ambiguous` (or `unknown` if nothing qualifies).

**Exceptions:** `GraphError` (base), `GraphValidationError` (has `.report`), `UnknownConceptError` (has `.query` and `.suggestions` as `(id, name, score)` tuples).

## 13. Integration guide

| Event in the product | Engine call |
| --- | --- |
| Learner types what they know | LLM extracts phrases, then `resolve_many`, then `LearnerState.from_self_report(ids)`. Ask the user about unresolved or ambiguous items |
| Learner picks a goal | `plan(goal, learner, options)`; send `plan.to_frontend()` to the UI |
| Start of a lesson step | `build_llm_context(step.concept_id, learner, plan=plan).to_prompt()` into the Gemini prompt |
| Follow-up question inside a lesson | `build_llm_context(current_concept, learner)` (no plan, no re-planning) |
| Step has action `verify` | Run a diagnostic first; record the result with `with_assessment(...)`; replan |
| Quiz or teach-back finished | `with_assessment(id, level, confidence)`; replan |
| Gemini returns concept ids | `validate_concept_refs(ids, ctx.allowed_concept_ids)`; discard invalid |
| Learner asks why a concept is in the path | Use `step.reason` or `explain_why(concept, target)` |

What the backend should persist: the learner's concept records (level, confidence, verified, verified\_at, plus the assessment evidence in its own table), the current goal and current concept. The plan itself can be recomputed on demand (it is cheap and deterministic).

Rules for the consumer:

1. Never mutate engine objects; replace the `LearnerState` after each change.
2. Treat `enrichment` as optional; never present it as required.
3. Render `stages` for long paths; do not truncate `steps`.
4. A step with action `verify` is a short diagnostic, not a lesson.
5. Concept ids are stable keys across graph, learner data and lesson content.
6. Do not pass LLM-produced ids to the engine without `resolve` or `validate_concept_refs`.

## 14. Testing

`test_graph_engine.py` has 47 tests (plus one that runs on your real graph when `GRAPH_JSON=/path/graph.json` is set). It uses `sample_graph.json` (40 concepts following the documented schema) and property tests on random DAGs cross-checked with `networkx` (ancestors, ordering, completeness, no known step scheduled); `PROP_SEED` and `PROP_ITERS` control the random runs. A 3000-node graph is also planned in the suite. Run `pytest -q test_graph_engine.py`.

## 15. Known limitations

- **Real graph not yet checked.** The engine was tested on a spec-conformant sample, not the 190-node `graph.json`. Load it with `strict=False` and read `engine.report`; run the tests with `GRAPH_JSON` set.
- **Optimistic planning** below claimed or stale concepts: their prerequisites appear only after a failed verification and a replan.
- **Implied knowledge** (default `skip`) trusts that verified knowledge implies its prerequisites. Use `implied_policy='ignore'` for stricter behaviour.
- **Token estimate** is a rough characters-per-token heuristic, not a model tokenizer.
- **Ordering** inside a valid path uses difficulty then id; it is not pedagogically tuned beyond that, and stages are chunked by count, not by meaning.
- **Fuzzy matching** is a heuristic; always let the user confirm ambiguous matches.
- **Eager ancestor sets** use memory proportional to graph depth times size.

## 16. Extending safely

Keep concept ids stable. To add a relation type or planning rule, update the constants and validation, add a test for the invariant it must preserve (section 7 guarantees), and re-run the property tests. Never let a non-`PREREQUISITE_OF` relation affect ordering.
