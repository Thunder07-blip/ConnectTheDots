"""
Tests for graph_engine.py.   Run:  pytest -q test_graph_engine.py
(Also runnable without pytest:  python test_graph_engine.py)

GRAPH_JSON=/path/to/real/graph.json  -> additionally runs invariants on your real graph.
"""
import copy
import json
import os
import random
from datetime import datetime, timedelta, timezone

import pytest

from graph_engine import (ALTERNATIVE_TO, EXTENDS, PART_OF, PREREQ, USED_IN, GraphEngine,
                          GraphError, GraphValidationError, LearnerState, Mastery, PlanOptions,
                          UnknownConceptError)

# --------------------------------------------------------------------------- #
# Sample graph that follows GRAPH_DOCUMENTATION.md (same ids / semantics)       #
# --------------------------------------------------------------------------- #
CORE, FOUND, ARCH, MODERN = ("Core Machine Learning", "Deep Learning Foundations",
                             "Deep Learning Architectures", "Modern AI and LLMs")
_N = [
    ("vectors", CORE, 1), ("matrices", CORE, 1), ("dot_product", CORE, 1), ("derivatives", CORE, 1),
    ("chain_rule", CORE, 2), ("gradient", CORE, 2), ("gradient_descent", CORE, 2),
    ("probability_basics", CORE, 1), ("supervised_learning", CORE, 1), ("linear_regression", CORE, 1),
    ("logistic_regression", CORE, 2),
    ("neuron", FOUND, 1), ("perceptron", FOUND, 1), ("mlp", FOUND, 2), ("softmax", FOUND, 2),
    ("embeddings", FOUND, 3), ("backpropagation", FOUND, 3), ("layer_normalization", FOUND, 3),
    ("encoder_decoder", ARCH, 3), ("attention_mechanism", ARCH, 3), ("query_key_value", ARCH, 3),
    ("scaled_dot_product_attention", ARCH, 3), ("self_attention", ARCH, 3),
    ("multi_head_attention", ARCH, 4), ("cross_attention", ARCH, 4), ("transformer_block", ARCH, 4),
    ("transformer_architecture", ARCH, 4), ("ffn", ARCH, 3), ("residual_connections", ARCH, 3),
    ("positional_encoding", ARCH, 3), ("rnn", ARCH, 3), ("lstm", ARCH, 3), ("gru", ARCH, 3),
    ("tokenization", MODERN, 1), ("pretraining", MODERN, 3), ("gpt", MODERN, 4), ("llm", MODERN, 3),
    ("prompt_engineering", MODERN, 2), ("in_context_learning", MODERN, 3), ("chain_of_thought", MODERN, 3),
]
_P = """vectors>dot_product matrices>dot_product derivatives>chain_rule derivatives>gradient
gradient>gradient_descent supervised_learning>linear_regression linear_regression>logistic_regression
probability_basics>logistic_regression logistic_regression>neuron neuron>perceptron perceptron>mlp
logistic_regression>softmax mlp>embeddings tokenization>embeddings chain_rule>backpropagation
mlp>backpropagation gradient_descent>backpropagation mlp>layer_normalization embeddings>encoder_decoder
encoder_decoder>attention_mechanism attention_mechanism>query_key_value query_key_value>scaled_dot_product_attention
softmax>scaled_dot_product_attention dot_product>scaled_dot_product_attention
scaled_dot_product_attention>self_attention self_attention>multi_head_attention
multi_head_attention>cross_attention cross_attention>transformer_architecture
multi_head_attention>transformer_block ffn>transformer_block residual_connections>transformer_block
layer_normalization>transformer_block transformer_block>transformer_architecture
embeddings>positional_encoding positional_encoding>transformer_architecture mlp>ffn mlp>residual_connections
mlp>rnn rnn>lstm rnn>gru transformer_architecture>pretraining pretraining>gpt gpt>llm
llm>prompt_engineering prompt_engineering>in_context_learning in_context_learning>chain_of_thought""".split()
_OTHER = [
    (EXTENDS, "lstm", "rnn"), (EXTENDS, "gru", "rnn"), (EXTENDS, "multi_head_attention", "self_attention"),
    (PART_OF, "multi_head_attention", "transformer_block"), (PART_OF, "ffn", "transformer_block"),
    (PART_OF, "residual_connections", "transformer_block"),
    (PART_OF, "layer_normalization", "transformer_block"),
    (PART_OF, "transformer_block", "transformer_architecture"),
    (USED_IN, "softmax", "scaled_dot_product_attention"), (USED_IN, "dot_product", "scaled_dot_product_attention"),
    (USED_IN, "positional_encoding", "transformer_architecture"),
    (ALTERNATIVE_TO, "gru", "lstm"),
]


def sample_graph():
    nodes = [{"id": i, "name": i.replace("_", " ").title(), "domain": d, "difficulty": df,
              "definition": f"Definition of {i}."} for i, d, df in _N]
    edges = []
    for p in _P:
        s, t = p.split(">")
        edges.append({"source": s, "target": t, "relation_type": PREREQ, "key": PREREQ})
    for rel, s, t in _OTHER:
        edges.append({"source": s, "target": t, "relation_type": rel, "key": rel})
    return {"directed": True, "multigraph": True, "graph": {"name": "sample"}, "nodes": nodes, "edges": edges}


@pytest.fixture(scope="module")
def engine():
    return GraphEngine.from_dict(sample_graph())


def verified(*ids, level=Mastery.UNDERSTOOD):
    st = LearnerState()
    for i in ids:
        st = st.with_assessment(i, level)
    return st


def assert_valid_plan(engine, plan, learner=None):
    """Core invariants that must hold for EVERY plan."""
    ids = plan.path_ids
    assert len(ids) == len(set(ids)), "duplicate steps"
    pos = {c: i for i, c in enumerate(ids)}
    for c in ids:
        for p in engine.direct_prerequisites(c):
            if p in pos:
                assert pos[p] < pos[c], f"{p} must precede {c}"
    # stages partition the path in order
    flat = [i for st in plan.stages for i in st.step_ids]
    assert flat == ids
    assert [s.index for s in plan.steps] == list(range(1, len(ids) + 1))
    # enrichment never overlaps the required path
    assert not ({e.concept_id for e in plan.enrichment} & set(ids))
    json.dumps(plan.to_dict())
    json.dumps(plan.to_frontend())


# --------------------------------------------------------------------------- #
# Loading & validation                                                         #
# --------------------------------------------------------------------------- #
def test_loads_clean(engine):
    assert len(engine) == len(_N)
    assert engine.report.ok and not engine.report.warnings


def test_cycle_is_fatal_even_when_not_strict():
    g = sample_graph()
    g["edges"].append({"source": "chain_of_thought", "target": "vectors", "relation_type": PREREQ})
    for strict in (True, False):
        with pytest.raises(GraphValidationError) as ei:
            GraphEngine.from_dict(g, strict=strict)
        assert "cycle" in str(ei.value)


def test_bad_data_reported_strict_and_lenient():
    g = sample_graph()
    g["nodes"].append(copy.deepcopy(g["nodes"][0]))                                    # duplicate id
    g["edges"] += [{"source": "ghost", "target": "mlp", "relation_type": PREREQ},      # dangling
                   {"source": "mlp", "target": "mlp", "relation_type": PREREQ},        # self loop
                   {"source": "mlp", "target": "neuron", "relation_type": "LIKES"}]    # bad relation
    with pytest.raises(GraphValidationError) as ei:
        GraphEngine.from_dict(g)
    assert len(ei.value.report.errors) == 4
    e = GraphEngine.from_dict(g, strict=False)       # bad items skipped, engine still usable
    assert len(e) == len(_N)
    assert_valid_plan(e, e.plan("self_attention"))


def test_soft_invariant_warnings():
    g = sample_graph()
    g["edges"].append({"source": "vectors", "target": "dot_product", "relation_type": PREREQ})  # dup
    g["edges"].append({"source": "chain_of_thought", "target": "gru", "relation_type": EXTENDS})  # not ancestor
    g["nodes"].append({"id": "lonely", "name": "Lonely", "domain": CORE, "difficulty": 9, "definition": ""})
    e = GraphEngine.from_dict(g)
    w = " | ".join(e.report.warnings)
    assert "duplicate edge" in w and "not a prerequisite ancestor" in w
    assert "isolated nodes: lonely" in w and "difficulty 9" in w


def test_structural_garbage():
    for bad in ({}, {"nodes": []}, [], "x", {"nodes": [{"id": "a"}], "edges": "nope"}):
        with pytest.raises(GraphValidationError):
            GraphEngine.from_dict(bad)
    with pytest.raises(GraphError):
        GraphEngine.from_json("/nonexistent/graph.json")


def test_accepts_links_key_and_relation_alias():
    g = sample_graph()
    g["links"] = [{"source": e["source"], "target": e["target"], "relation": e["relation_type"]}
                  for e in g.pop("edges")]
    assert GraphEngine.from_dict(g).num_edges == len(_P) + len(_OTHER)


# --------------------------------------------------------------------------- #
# Resolution                                                                   #
# --------------------------------------------------------------------------- #
def test_resolve(engine):
    assert engine.resolve("self_attention").concept_id == "self_attention"
    assert engine.resolve("Self-Attention").status == "exact"
    assert engine.resolve("QKV").concept_id == "query_key_value"
    assert engine.resolve("transformers").concept_id == "transformer_architecture"
    r = engine.resolve("backpropogation")                    # typo
    assert r.status == "fuzzy" and r.concept_id == "backpropagation"
    assert engine.resolve("quantum chromodynamics").status == "unknown"
    assert engine.resolve("").status == "unknown" and engine.resolve(None).status == "unknown"
    assert engine.resolve("attention").concept_id == "attention_mechanism"   # alias beats ambiguity


def test_ambiguous_resolution_has_candidates(engine):
    r = engine.resolve("cross")
    assert r.concept_id is None and r.status in ("ambiguous", "unknown")


def test_unknown_target_raises_with_suggestions(engine):
    with pytest.raises(UnknownConceptError) as ei:
        engine.plan("flash attn banana")
    assert isinstance(ei.value.suggestions, list)
    with pytest.raises(UnknownConceptError):
        engine.node("nope")


def test_user_alias_override():
    e = GraphEngine.from_dict(sample_graph(), aliases={"the transformer paper": "transformer_architecture",
                                                       "x": "does_not_exist"})
    assert e.resolve("The Transformer Paper").concept_id == "transformer_architecture"
    assert any("does_not_exist" in w for w in e.report.warnings)


# --------------------------------------------------------------------------- #
# Planning                                                                     #
# --------------------------------------------------------------------------- #
def test_cold_start_full_closure(engine):
    plan = engine.plan("self_attention")
    assert_valid_plan(engine, plan)
    assert set(plan.path_ids) == set(engine.ancestors("self_attention")) | {"self_attention"}
    assert plan.path_ids[-1] == "self_attention" and "cold_start" in plan.flags
    assert plan.status == "ok" and plan.steps[-1].is_target


def test_matches_documentation_reference_algorithm(engine):
    """Docs: needed = ancestors | {target}; missing = needed - known. With nothing known, identical sets."""
    for t in ("llm", "transformer_architecture", "lstm", "backpropagation"):
        assert set(engine.plan(t).path_ids) == set(engine.ancestors(t)) | {t}


def test_verified_knowledge_is_skipped_and_ancestors_implied(engine):
    plan = engine.plan("self_attention", verified("embeddings"))
    assert_valid_plan(engine, plan)
    assert "embeddings" not in plan.path_ids
    # ancestors of verified 'embeddings' (mlp, neuron, tokenization ...) are assumed, not taught
    for c in ("mlp", "neuron", "tokenization", "logistic_regression"):
        assert c not in plan.path_ids and c in plan.implied_in_scope
    assert "embeddings" in plan.known_in_scope
    assert plan.step("encoder_decoder").requires_known == ["embeddings"]   # bridge anchor
    # but unrelated prerequisites (softmax branch) are still required and verified individually
    assert "softmax" in plan.path_ids and "dot_product" in plan.path_ids


def test_implied_policy_ignore_follows_strict_doc_reading(engine):
    st = verified("embeddings")
    skip = engine.plan("transformer_architecture", st)                       # mlp assumed (ancestor of embeddings)
    ign = engine.plan("transformer_architecture", st, PlanOptions(implied_policy="ignore"))
    assert_valid_plan(engine, skip)
    assert_valid_plan(engine, ign)
    assert "mlp" not in skip.path_ids and "mlp" in ign.path_ids          # reached via ffn / residual branch
    assert "embeddings" not in ign.path_ids


def test_self_report_needs_verification_and_is_not_expanded(engine):
    plan = engine.plan("self_attention", LearnerState.from_self_report(["embeddings", "softmax"]))
    assert_valid_plan(engine, plan)
    a = {s.concept_id: s for s in plan.steps}
    assert a["embeddings"].action == "verify" and a["softmax"].action == "verify"
    assert "mlp" not in plan.path_ids          # optimistic: not expanded below a claim
    assert "contains_verification_steps" in plan.flags and "has_unverified_claims" in plan.flags
    # trusting self-report flips them to known
    plan2 = engine.plan("self_attention", LearnerState.from_self_report(["embeddings", "softmax"]),
                        PlanOptions(trust_self_report=True))
    assert "embeddings" not in plan2.path_ids and "softmax" not in plan2.path_ids


def test_replan_after_failed_verification_expands(engine):
    claim = LearnerState.from_self_report(["embeddings"])
    assert "mlp" not in engine.plan("encoder_decoder", claim).path_ids
    failed = claim.with_assessment("embeddings", Mastery.NOT_INTRODUCED)
    p = engine.plan("encoder_decoder", failed)
    assert_valid_plan(engine, p)
    assert "mlp" in p.path_ids and p.step("embeddings").action == "learn"


def test_partial_is_reinforced_and_expanded(engine):
    st = verified("embeddings").with_assessment("softmax", Mastery.EMERGING, 0.4)
    plan = engine.plan("scaled_dot_product_attention", st)
    assert plan.step("softmax").action == "reinforce"
    assert_valid_plan(engine, plan)


def test_goal_level_deepen(engine):
    st = verified("self_attention", level=Mastery.UNDERSTOOD)
    assert engine.plan("self_attention", st).status == "target_known"
    deep = engine.plan("self_attention", st, PlanOptions(goal_level="demonstrated"))
    assert deep.status == "ok" and deep.path_ids == ["self_attention"]
    assert deep.steps[0].action == "reinforce"


def test_target_already_known(engine):
    plan = engine.plan("self_attention", verified("self_attention"))
    assert plan.status == "target_known" and plan.steps == [] and plan.stages == []
    assert "multi_head_attention" in plan.next_topics        # what to learn next
    assert plan.to_frontend()["stages"] == []


def test_claimed_target_verified_first_with_contingency(engine):
    plan = engine.plan("self_attention", LearnerState.from_self_report(["self_attention"]))
    assert plan.status == "verify_target_first"
    assert plan.path_ids == ["self_attention"] and plan.steps[0].action == "verify"
    assert set(plan.contingency_path) == set(engine.ancestors("self_attention")) | {"self_attention"}


def test_implied_target_becomes_quick_check_not_silently_done(engine):
    plan = engine.plan("self_attention", verified("llm"))      # knowing llm implies self_attention ancestry
    assert plan.status == "verify_target_first"
    assert plan.steps[0].action == "verify" and "llm" in plan.steps[0].reason.lower() or "Llm" in plan.steps[0].reason


def test_stale_evidence_reverified(engine):
    now = datetime(2026, 12, 5, tzinfo=timezone.utc)
    old = LearnerState().with_assessment("softmax", Mastery.UNDERSTOOD, at=now - timedelta(days=400))
    fresh = LearnerState().with_assessment("softmax", Mastery.UNDERSTOOD, at=now - timedelta(days=5))
    o = PlanOptions(stale_after_days=180, now=now)
    assert engine.plan("scaled_dot_product_attention", old, o).step("softmax").action == "verify"
    assert engine.plan("scaled_dot_product_attention", fresh, o).step("softmax") is None
    naive = LearnerState().with_assessment("softmax", Mastery.UNDERSTOOD, at=datetime(2020, 1, 1))  # naive dt
    assert engine.plan("scaled_dot_product_attention", naive, o).step("softmax").action == "verify"


def test_min_confidence(engine):
    st = LearnerState().with_assessment("softmax", Mastery.UNDERSTOOD, confidence=0.2)
    p = engine.plan("scaled_dot_product_attention", st, PlanOptions(min_confidence=0.5))
    assert p.step("softmax").action == "reinforce"


def test_multiple_targets_share_prerequisites(engine):
    plan = engine.plan(["lstm", "self_attention"])
    assert_valid_plan(engine, plan)
    assert set(plan.path_ids) == (set(engine.ancestors("lstm")) | set(engine.ancestors("self_attention"))
                                  | {"lstm", "self_attention"})
    assert engine.plan(["lstm", "lstm"]).targets == ["lstm"]       # dedupe
    with pytest.raises(ValueError):
        engine.plan([])


def test_name_target_is_resolved_with_warning(engine):
    plan = engine.plan("Self Attention")
    assert plan.targets == ["self_attention"] or plan.targets
    plan = engine.plan("backprop")
    assert plan.targets == ["backpropagation"] and any("interpreted" in w for w in plan.warnings)


def test_deterministic(engine):
    st = verified("embeddings", "dot_product")
    a, b = engine.plan("transformer_architecture", st), engine.plan("transformer_architecture", st)
    assert a.to_dict() == b.to_dict()


def test_easier_branches_first_and_just_in_time(engine):
    ids = engine.plan("scaled_dot_product_attention").path_ids
    # dot_product's own prerequisites come right before it, not all roots up-front
    assert ids.index("vectors") < ids.index("dot_product")
    assert ids.index("dot_product") < ids.index("scaled_dot_product_attention")


def test_explain_why(engine):
    chain = engine.explain_why("softmax", "self_attention")
    assert chain == ["softmax", "scaled_dot_product_attention", "self_attention"]
    assert engine.explain_why("self_attention", "softmax") is None
    assert engine.explain_why("vectors", "vectors") == ["vectors"]


# --------------------------------------------------------------------------- #
# Q1: chain too small                                                          #
# --------------------------------------------------------------------------- #
def test_short_path_root_topic_gets_flag_not_fake_prereqs(engine):
    plan = engine.plan("vectors")                       # root concept: chain of exactly 1
    assert plan.path_ids == ["vectors"] and "short_path" in plan.flags
    assert plan.depth_layers[0] == "intuition"          # lesson depth, not chain length, carries content
    assert plan.next_topics                              # something to move on to


def test_short_path_enrichment_is_optional_and_separate(engine):
    st = verified("query_key_value", "softmax", "dot_product")   # everything for sdpa known
    plan = engine.plan("scaled_dot_product_attention", st, PlanOptions(min_steps=3))
    assert plan.path_ids == ["scaled_dot_product_attention"] and "short_path" in plan.flags
    roles = {e.role for e in plan.enrichment}
    assert "anchor_refresh" in roles                    # bridge from what the learner knows
    assert all(e.optional for e in plan.enrichment)
    assert len(plan.enrichment) <= 4
    assert_valid_plan(engine, plan)


def test_comparison_hook_checks_both_directions(engine):
    for t in ("lstm", "gru"):                           # edge stored once (gru->lstm)
        plan = engine.plan(t, verified("rnn", "mlp"), PlanOptions(min_steps=3))
        assert any(e.role == "comparison" for e in plan.enrichment), t


def test_no_enrichment_when_path_long_enough(engine):
    assert engine.plan("transformer_architecture").enrichment == []


def test_min_steps_zero_disables_short_path(engine):
    assert "short_path" not in engine.plan("vectors", options=PlanOptions(min_steps=0)).flags


# --------------------------------------------------------------------------- #
# Q2/long chains: stages + LLM window                                          #
# --------------------------------------------------------------------------- #
def test_long_path_is_staged_not_truncated(engine):
    plan = engine.plan("chain_of_thought", options=PlanOptions(stage_size=6, long_path_threshold=15))
    assert "long_path" in plan.flags and len(plan.steps) > 15
    assert all(len(s.step_ids) <= 6 for s in plan.stages) and len(plan.stages) >= 3
    assert_valid_plan(engine, plan)           # required path remains COMPLETE (integrity)
    fe = plan.to_frontend()
    assert sum(len(s["steps"]) for s in fe["stages"]) == len(plan.steps)


def test_frontend_payload_shape(engine):
    plan = engine.plan("self_attention", verified("embeddings"))
    fe = plan.to_frontend()
    ids = {n["id"] for n in fe["graph"]["nodes"]}
    assert all(e["source"] in ids and e["target"] in ids for e in fe["graph"]["edges"])
    states = {n["id"]: n["state"] for n in fe["graph"]["nodes"]}
    assert states["embeddings"] == "known" and states["self_attention"] == "to_learn"
    assert fe["summary"]["required_steps"] == len(plan.steps)


# --------------------------------------------------------------------------- #
# Learner model                                                                #
# --------------------------------------------------------------------------- #
def test_self_report_never_overwrites_assessment():
    st = LearnerState().with_assessment("softmax", Mastery.EMERGING)
    st2 = st.with_self_report(["softmax"], Mastery.DEMONSTRATED)
    assert st2.get("softmax").level == Mastery.EMERGING and st2.get("softmax").verified


def test_learner_parsing_is_lenient_and_sanitised(engine):
    raw = {"concepts": {"embeddings": {"level": "demonstrated", "confidence": 0.9, "source": "assessed"},
                        "softmax": "understood",
                        "attention_is_all_you_need": {"level": "understood"},     # not in graph
                        "mlp": {"level": "wizard"},                                # bad level
                        "neuron": {"level": 2, "confidence": "NaN"}}}
    plan = engine.plan("self_attention", raw)
    w = " ".join(plan.warnings)
    assert "attention_is_all_you_need" in w and "wizard" in w
    assert "embeddings" in plan.known_in_scope                  # source=assessed => verified
    assert plan.step("softmax").action == "verify"              # bare level => unverified
    assert_valid_plan(engine, plan)
    with pytest.raises(ValueError):
        LearnerState.from_dict({"concepts": {"x": {"level": "wizard"}}}, lenient=False)
    assert engine.plan("vectors", None).status == "ok"
    with pytest.raises(TypeError):
        engine.plan("vectors", 5)


def test_options_validation():
    for kw in ({"implied_policy": "x"}, {"stage_size": 0}, {"known_threshold": 0},
               {"min_steps": -1}, {"stale_after_days": -1}):
        with pytest.raises(ValueError):
            PlanOptions(**kw)
    assert PlanOptions(known_threshold="demonstrated").known_threshold == Mastery.DEMONSTRATED


# --------------------------------------------------------------------------- #
# LLM context                                                                  #
# --------------------------------------------------------------------------- #
def test_llm_context_is_a_window_not_the_chain(engine):
    st = verified("embeddings")
    plan = engine.plan("transformer_architecture", st)
    ctx = engine.build_llm_context("query_key_value", st, plan=plan)
    text = ctx.to_prompt()
    assert ctx.current["id"] == "query_key_value" and ctx.progress["of"] == len(plan.steps)
    assert len(ctx.upcoming) <= 3 and len(ctx.allowed_concept_ids) < len(plan.steps) + 5
    assert "Allowed concept ids" in text and "never invent" in text
    assert ctx.estimated_tokens <= 1200 and not ctx.over_budget
    json.dumps(ctx.to_dict())


def test_llm_context_anchor_is_verified_knowledge_only(engine):
    st = verified("embeddings").with_self_report(["encoder_decoder"])
    ctx = engine.build_llm_context("attention_mechanism", st)
    assert [a["id"] for a in ctx.anchors] == ["embeddings"]   # nearest VERIFIED knowledge (2 steps back)
    assert "2 steps back" in ctx.anchors[0]["link"] and not ctx.cold_start
    assert any(c["id"] == "encoder_decoder" for c in ctx.unverified_claims)   # claim flagged, not an anchor
    only_claim = engine.build_llm_context("attention_mechanism", LearnerState.from_self_report(["encoder_decoder"]))
    assert only_claim.anchors == [] and only_claim.cold_start
    st2 = verified("encoder_decoder")
    assert engine.build_llm_context("attention_mechanism", st2).anchors[0]["id"] == "encoder_decoder"


def test_llm_context_cold_start_guardrail(engine):
    ctx = engine.build_llm_context("vectors")
    assert ctx.cold_start and any("everyday intuition" in g for g in ctx.guardrails)


def test_llm_context_budget_trimming(engine):
    st = verified("embeddings", "softmax", "dot_product")
    full = engine.build_llm_context("scaled_dot_product_attention", st, token_budget=5000)
    small = engine.build_llm_context("scaled_dot_product_attention", st, token_budget=250)
    assert small.estimated_tokens <= full.estimated_tokens
    assert small.truncated and small.estimated_tokens <= 250 or small.over_budget
    tiny = engine.build_llm_context("scaled_dot_product_attention", st, token_budget=100)
    assert tiny.over_budget or tiny.estimated_tokens <= 100        # never crashes; flags honestly
    with pytest.raises(ValueError):
        engine.build_llm_context("vectors", token_budget=10)


def test_llm_context_actions(engine):
    st = LearnerState.from_self_report(["softmax"])
    plan = engine.plan("scaled_dot_product_attention", st)
    assert engine.build_llm_context("softmax", st, plan=plan).current["action"] == "verify"
    assert any("diagnostic" in g for g in engine.build_llm_context("softmax", st, plan=plan).guardrails)
    known = verified("softmax")
    assert engine.build_llm_context("softmax", known).current["action"] == "deepen"


def test_hooks_are_relation_labelled_and_not_prerequisites(engine):
    ctx = engine.build_llm_context("lstm", verified("rnn"))
    rel = {h["id"]: h["relation"] for h in ctx.hooks}
    assert rel["rnn"] == "builds_on" and rel["gru"] == "alternative"
    assert next(h for h in ctx.hooks if h["id"] == "rnn")["learner_knows"]


def test_validate_concept_refs(engine):
    ctx = engine.build_llm_context("softmax")
    valid, invalid = engine.validate_concept_refs(["softmax", "made_up", 5, "gpt"], ctx.allowed_concept_ids)
    assert valid == ["softmax"] and invalid == ["made_up", 5, "gpt"]
    assert engine.validate_concept_refs(["gpt"])[0] == ["gpt"]


# --------------------------------------------------------------------------- #
# Property tests on random DAGs (cross-checked against networkx if present)    #
# --------------------------------------------------------------------------- #
def random_graph(rng, n):
    ids = [f"n{i}" for i in range(n)]
    diff = {i: rng.randint(1, 5) for i in ids}
    nodes = [{"id": i, "name": i.upper(), "domain": "D", "difficulty": diff[i], "definition": ""} for i in ids]
    edges = []
    for j in range(1, n):
        for i in rng.sample(range(j), k=min(j, rng.randint(0, 3))):
            edges.append({"source": ids[i], "target": ids[j], "relation_type": PREREQ})
    for _ in range(n // 2):
        a, b = rng.sample(ids, 2)
        edges.append({"source": a, "target": b,
                      "relation_type": rng.choice([PART_OF, USED_IN, ALTERNATIVE_TO])})
    return {"nodes": nodes, "edges": edges}


def test_property_random_graphs_and_learners():
    nx = pytest.importorskip("networkx")
    rng = random.Random(int(os.environ.get('PROP_SEED', 1234)))
    for _ in range(int(os.environ.get('PROP_ITERS', 60))):
        g = random_graph(rng, rng.randint(2, 45))
        e = GraphEngine.from_dict(g, strict=False)
        PG = nx.DiGraph()
        PG.add_nodes_from(n["id"] for n in g["nodes"])
        PG.add_edges_from((x["source"], x["target"]) for x in g["edges"] if x["relation_type"] == PREREQ)
        ids = list(PG.nodes)
        for _ in range(8):
            learner = LearnerState()
            for c in rng.sample(ids, rng.randint(0, len(ids))):
                lvl = rng.choice(list(Mastery))
                if rng.random() < 0.5:
                    learner = learner.with_assessment(c, lvl)
                else:
                    learner = learner.with_self_report([c], lvl)
            targets = rng.sample(ids, rng.randint(1, min(3, len(ids))))
            opts = PlanOptions(implied_policy=rng.choice(["skip", "ignore"]),
                               trust_self_report=rng.random() < 0.3, stage_size=rng.randint(1, 7))
            plan = e.plan(targets, learner, opts)
            assert_valid_plan(e, plan)
            # ancestors agree with networkx
            for t in targets:
                assert e.ancestors(t) == frozenset(nx.ancestors(PG, t))
            # no known step is ever scheduled; every scheduled step is needed (within target closure)
            closure = set(targets).union(*[nx.ancestors(PG, t) for t in targets])
            assert set(plan.path_ids) <= closure
            # completeness: every direct prerequisite of a step is either earlier in the path,
            # or already secure (known/implied) - nothing silently dropped
            known = set(plan.known_in_scope) | set(plan.implied_in_scope)
            pos = {c: i for i, c in enumerate(plan.path_ids)}
            for c in plan.path_ids:
                step = plan.step(c)
                if step.action == "verify":
                    continue                      # optimistic: expanded only if verification fails
                for p in e.direct_prerequisites(c):
                    assert p in pos and pos[p] < pos[c] or p in known, (c, p)
            # empty learner (+ no tricks) == documentation's reference algorithm
            ref = e.plan(targets, None)
            assert set(ref.path_ids) == closure
            order = ref.path_ids
            assert order == list(nx.lexicographical_topological_sort(PG.subgraph(order), key=order.index)) \
                or all(order.index(u) < order.index(v) for u, v in PG.subgraph(order).edges)


def test_scales_to_a_big_graph():
    rng = random.Random(7)
    g = random_graph(rng, 3000)
    e = GraphEngine.from_dict(g, strict=False)
    plan = e.plan("n2999")
    assert_valid_plan(e, plan)


# --------------------------------------------------------------------------- #
# Optional: your real graph                                                    #
# --------------------------------------------------------------------------- #
@pytest.mark.skipif(not os.environ.get("GRAPH_JSON"), reason="set GRAPH_JSON to test the real graph")
def test_real_graph():
    e = GraphEngine.from_json(os.environ["GRAPH_JSON"])
    print(e.report.summary(), e.report.warnings[:5])
    assert len(e) >= 100
    for t in ("self_attention", "transformer_architecture", "chain_of_thought", "qlora", "vectors"):
        if t in e:
            assert_valid_plan(e, e.plan(t))
            e.build_llm_context(t)


if __name__ == "__main__":
    raise SystemExit(pytest.main([__file__, "-q"]))
