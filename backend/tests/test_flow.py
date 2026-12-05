import pytest
from fastapi.testclient import TestClient

from backend.config import Settings
from backend.llm import FakeLLM, LLMError, parse_json_object
from backend.main import build_orchestrator, create_app
from backend.store import Store
from backend.tools import attention_tool


@pytest.fixture
def orch():
    return build_orchestrator(Settings(llm_provider="fake"), store=Store())


@pytest.fixture
def client(orch):
    return TestClient(create_app(orch))


def correct_choice(orch, lesson_key, check_id):
    return next(b["correct"] for b in orch.store.get_lesson(lesson_key)["blocks"] if b.get("id") == check_id)


def test_end_to_end(client, orch):
    h = client.get("/health").json()
    assert h["ok"] and h["llm"] == "fake" and h["concepts"] == 190 and h["chunks"] > 190
    r = client.post("/api/start", json={"learner_id": "u1",
        "background": "I know embeddings, softmax and neural networks. Teach me Transformers."}).json()
    assert r["status"] == "ok" and r["claims_resolved"]
    assert r["plan"]["targets"] == ["transformer_architecture"]
    assert "correct" not in str(r["diagnostic"])  # answers never leak
    assert r["trace"] and any(s["kind"] == "llm" and s["name"] == "j1_extract" for s in r["trace"])
    for q in r["diagnostic"]:
        a = client.post("/api/diagnostic/answer", json={"learner_id": "u1", "question_id": q["id"], "choice": 0}).json()
        assert "plan" in a and "feedback" in a
    L = client.post("/api/lesson", json={"learner_id": "u1"}).json()
    assert L["status"] == "ok" and not L["lesson"]["degraded"]
    kinds = {b["t"] for b in L["lesson"]["blocks"]}
    assert {"connect", "check"} <= kinds
    assert all("correct" not in b for b in L["lesson"]["blocks"] if b["t"] == "check")
    chk = next(b for b in L["lesson"]["blocks"] if b["t"] == "check")
    good = correct_choice(orch, L["lesson_key"], chk["id"])
    c = client.post("/api/check", json={"learner_id": "u1", "lesson_key": L["lesson_key"], "check_id": chk["id"], "choice": good}).json()
    assert c["correct"] and c["concept_level"] == "understood"
    p = client.get("/api/plan/u1").json()          # resume
    assert chk["concept"] in p["completed"] and p["next_concept"] != chk["concept"]
    assert client.post("/api/followup", json={"learner_id": "u1", "concept_id": "self_attention", "question": "why?"}).json()["blocks"]
    assert client.get(f"/api/why/u1/{p['next_concept']}").json()["reason"]
    d = client.get("/api/dashboard/u1").json()
    assert d["counts"]["understood"] >= 1 and d["next"] and d["activity"]


def test_ambiguous_phrase_goes_back_to_learner(orch):
    r = orch.start("u2", "I know tokens and softmax")
    assert any(u["phrase"].lower().startswith("tokens") for u in r["needs_clarification"])


def test_lesson_cached(orch):
    orch.start("u3", "I know softmax")
    a = orch.lesson("u3", "self_attention")
    b = orch.lesson("u3", "self_attention")
    assert a["lesson_key"] == b["lesson_key"]
    assert any(s["kind"] == "cache" for s in b["trace"])


def test_self_attention_lesson_has_tool_backed_visuals(orch):
    orch.start("u3b", "I know softmax")
    L = orch.lesson("u3b", "self_attention")["lesson"]
    hm = next(b for b in L["blocks"] if b["t"] == "heatmap")
    m = L["tool_results"][hm["matrix_ref"]]
    assert m["kind"] == "matrix" and all(abs(sum(r) - 1) < 1e-3 for r in m["matrix"])
    row = m["matrix"][m["tokens"].index("it")]
    assert m["tokens"][row.index(max(row))] == "animal"     # the toy model makes "it" look at "animal"
    ch = next(b for b in L["blocks"] if b["t"] == "chart")
    assert L["tool_results"][ch["series_ref"]]["kind"] == "series"
    assert not L["visual_issues"]


def test_generic_lesson_gets_graph_flow_and_sources(orch):
    orch.start("u3c", "I know vectors")
    L = orch.lesson("u3c", "softmax")["lesson"]
    assert any(b["t"] == "flow" for b in L["blocks"]) and L["sources"]
    assert L["blocks"][-1]["t"] == "check" and L["blocks"][1]["t"] == "connect"


def test_hallucinated_concept_in_check_is_dropped_then_repaired_then_fallback(orch):
    class Bad(FakeLLM):
        def _j4_lesson(self, p):
            out = super()._j4_lesson(p)
            out["blocks"][-1]["concept"] = "not_a_concept"
            return out
        def _j8_repair(self, p):
            return p["invalid"]  # repair fails too
    orch.jobs.llm = Bad()
    orch.start("u4", "I know softmax")
    L = orch.lesson("u4", "self_attention")["lesson"]
    assert L["degraded"] and all(b["t"] == "p" for b in L["blocks"])


def test_missing_connect_limit_rejected(orch):
    class NoLimit(FakeLLM):
        def _j4_lesson(self, p):
            out = super()._j4_lesson(p)
            out["blocks"][1]["limit"] = ""
            return out
        def _j8_repair(self, p):
            return FakeLLM()._j4_lesson({"context": orch.engine.build_llm_context("self_attention").to_dict()})
    orch.jobs.llm = NoLimit()
    orch.start("u5", "I know softmax")
    r = orch.lesson("u5", "self_attention")
    assert not r["lesson"]["degraded"]  # repaired once
    assert [s["name"] for s in r["trace"] if s["kind"] == "llm"] == ["j4_lesson", "j8_repair"]


def test_llm_outage_degrades_never_errors(orch):
    class Down(FakeLLM):
        def complete_json(self, *a, **k): raise LLMError("quota")
    orch.jobs.llm = Down()
    orch.store.save_learner("u6", {"state": {}, "goal": "transformer_architecture", "persona": "rahul_verma",
                                    "depth": "intuition", "completed": [], "pending": {}, "misses": 0})
    L = orch.lesson("u6", "self_attention")["lesson"]
    assert L["degraded"]


def test_gemini_outage_falls_back_to_offline_generator(orch):
    class DownGemini(FakeLLM):
        name = "gemini"
        def complete_json(self, *a, **k): raise LLMError("503")
    orch.jobs.llm = DownGemini()
    orch.start("u6b", "I know softmax")
    L = orch.lesson("u6b", "softmax")["lesson"]
    assert not L["degraded"] and L["source"] == "offline" and L["notice"]
    assert orch.followup("u6b", "softmax", "what is it?")["blocks"]


def test_two_misses_offer_persona_switch(orch):
    orch.start("u7", "I know softmax")
    L = orch.lesson("u7", "self_attention")
    chk = next(b for b in L["lesson"]["blocks"] if b["t"] == "check")
    wrong = (correct_choice(orch, L["lesson_key"], chk["id"]) + 1) % len(chk["options"])
    r = None
    for _ in range(2):
        r = orch.check("u7", L["lesson_key"], chk["id"], wrong)
    assert not r["correct"] and r["offer_persona_switch"] and r["alternate_personas"]
    assert orch.switch_persona("u7", "karthik_reddy")["persona"] == "karthik_reddy"


def test_persona_routing_from_profile(orch):
    assert orch.route_persona({"preferred_depth": "implementation", "programming_level": "advanced"}) == "karthik_reddy"
    assert orch.route_persona({"preferred_depth": "mathematics", "math_level": "intermediate"}) == "vikram_rao"
    assert orch.route_persona({"learning_preference": "visual"}) == "ananya_iyer"
    assert orch.route_persona({}) == "rahul_verma"
    r = orch.start("u8", "I know softmax", profile={"preferred_depth": "mathematics", "math_level": "advanced"})
    assert r["persona"]["id"] == "vikram_rao" and r["depth"] == "mathematics"


def test_explain_differently_modes(orch):
    orch.start("u9", "I know vectors")
    for mode in ("simpler", "analogy", "math", "code", "deeper"):
        r = orch.explain("u9", "scaled_dot_product_attention", mode)
        assert r["blocks"] and r["mode"] == mode


def test_why_is_answered_by_graph_not_llm(orch):
    orch.start("u10", "")
    r = orch.followup("u10", None, "Why is softmax in my path?")
    assert r["kind"] == "why" and r["chain"][-1] == "transformer_architecture"
    assert not any(s["kind"] == "llm" for s in r["trace"])


def test_unknown_learner_404(client):
    assert client.post("/api/lesson", json={"learner_id": "nobody"}).status_code == 404


def test_bad_learner_id_rejected(client):
    assert client.post("/api/start", json={"learner_id": "../etc", "background": ""}).status_code == 422


def test_teach_back_free_text(client):
    client.post("/api/start", json={"learner_id": "t1", "background": "I know softmax"})
    good = "Attention where queries, keys and values come from the same sequence so each token gathers context from every other token"
    r = client.post("/api/teachback", json={"learner_id": "t1", "concept_id": "self_attention", "answer": good}).json()
    assert r["level"] in ("understood", "demonstrated") and r["feedback"]
    r = client.post("/api/teachback", json={"learner_id": "t1", "concept_id": "self_attention", "answer": "no idea"}).json()
    assert r["level"] == "not_introduced"


def test_catalogue_endpoints(client):
    c = client.get("/api/concepts").json()
    assert len(c["concepts"]) == 190 and any(g["id"] == "transformer_architecture" for g in c["goals"])
    assert len(client.get("/api/personas").json()["personas"]) == 4


def test_parse_json_object_tolerates_fences():
    assert parse_json_object('```json\n{"a": 1}\n```') == {"a": 1}
    assert parse_json_object('Here you go: {"a": 2} thanks') == {"a": 2}
    assert parse_json_object('[{"t":"p","text":"x"}]') == {"blocks": [{"t": "p", "text": "x"}]}
    assert parse_json_object('[{"phrase":"a"},{"phrase":"b"}]') == {"items": [{"phrase": "a"}, {"phrase": "b"}]}


def test_attention_tool_matches_frontend_toy():
    m = attention_tool(["it", "animal", "road"])
    assert m["tokens"] == ["it", "animal", "road"] and abs(sum(m["matrix"][0]) - 1) < 1e-3


def test_dotenv_loaded(tmp_path, monkeypatch):
    from backend import config
    (tmp_path / ".env").write_text("CTD_TEST_KEY=abc\n")
    monkeypatch.delenv("CTD_TEST_KEY", raising=False)
    config._load_dotenv(tmp_path / ".env")
    import os
    assert os.environ["CTD_TEST_KEY"] == "abc"
