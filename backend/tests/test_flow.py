import pytest
from fastapi.testclient import TestClient

from backend.llm import FakeLLM, LLMError
from backend.main import build_orchestrator, create_app
from backend.store import Store
from backend.config import Settings


@pytest.fixture
def orch():
    return build_orchestrator(Settings(llm_provider="fake"), store=Store())


@pytest.fixture
def client(orch):
    return TestClient(create_app(orch))


def test_end_to_end(client):
    h = client.get("/health").json()
    assert h["ok"] and h["llm"] == "fake" and h["concepts"] == 190
    r = client.post("/api/start", json={"learner_id": "u1",
        "background": "I know embeddings, softmax and neural networks. Teach me Transformers."}).json()
    assert r["status"] == "ok" and r["claims_resolved"]
    assert r["plan"]["targets"] == ["transformer_architecture"]
    assert "correct" not in str(r["diagnostic"])  # answers never leak
    for q in r["diagnostic"]:
        a = client.post("/api/diagnostic/answer", json={"learner_id": "u1", "question_id": q["id"], "choice": 0}).json()
        assert "plan" in a
    L = client.post("/api/lesson", json={"learner_id": "u1"}).json()
    assert L["status"] == "ok" and not L["lesson"]["degraded"]
    kinds = {b["t"] for b in L["lesson"]["blocks"]}
    assert {"connect", "check"} <= kinds
    assert all("correct" not in b for b in L["lesson"]["blocks"] if b["t"] == "check")
    chk = next(b for b in L["lesson"]["blocks"] if b["t"] == "check")
    c = client.post("/api/check", json={"learner_id": "u1", "lesson_key": L["lesson_key"], "check_id": chk["id"], "choice": 0}).json()
    assert c["correct"] and c["concept_level"] == "understood"
    p = client.get("/api/plan/u1").json()          # resume
    assert chk["concept"] in p["completed"] and p["next_concept"] != chk["concept"]
    assert client.post("/api/followup", json={"learner_id": "u1", "concept_id": "self_attention", "question": "why?"}).json()["blocks"]
    assert client.get(f"/api/why/u1/{p['next_concept']}").json()["reason"]


def test_ambiguous_phrase_goes_back_to_learner(orch):
    r = orch.start("u2", "I know tokens and softmax")
    assert any(u["phrase"].lower().startswith("tokens") for u in r["needs_clarification"])


def test_lesson_cached(orch):
    orch.start("u3", "I know softmax")
    a = orch.lesson("u3", "self_attention")
    b = orch.lesson("u3", "self_attention")
    assert a["lesson_key"] == b["lesson_key"]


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
            out = FakeLLM()._j4_lesson({"context": orch.engine.build_llm_context("self_attention").to_dict()})
            return out
    orch.jobs.llm = NoLimit()
    orch.start("u5", "I know softmax")
    L = orch.lesson("u5", "self_attention")["lesson"]
    assert not L["degraded"]  # repaired once


def test_llm_outage_degrades_never_errors(orch):
    class Down(FakeLLM):
        def complete_json(self, *a, **k): raise LLMError("quota")
    orch.jobs.llm = Down()
    orch.start.__self__  # noqa
    orch.store.save_learner("u6", {"state": {}, "goal": "transformer_architecture", "persona": "rahul_verma",
                                    "depth": "intuition", "completed": [], "pending": {}, "misses": 0})
    L = orch.lesson("u6", "self_attention")["lesson"]
    assert L["degraded"]


def test_two_misses_offer_persona_switch(orch):
    orch.start("u7", "I know softmax")
    L = orch.lesson("u7", "self_attention")
    chk = next(b for b in L["lesson"]["blocks"] if b["t"] == "check")
    r = None
    for _ in range(2):
        r = orch.check("u7", L["lesson_key"], chk["id"], 2)
    assert not r["correct"] and r["offer_persona_switch"]
    assert orch.switch_persona("u7", "karthik_reddy")["persona"] == "karthik_reddy"


def test_unknown_learner_404(client):
    assert client.post("/api/lesson", json={"learner_id": "nobody"}).status_code == 404


def test_teach_back_free_text(client):
    client.post("/api/start", json={"learner_id": "t1", "background": "I know softmax"})
    good = "Attention where queries, keys and values come from the same sequence so each token gathers context from every other token"
    r = client.post("/api/teachback", json={"learner_id": "t1", "concept_id": "self_attention", "answer": good}).json()
    assert r["level"] in ("understood", "demonstrated")
    r = client.post("/api/teachback", json={"learner_id": "t1", "concept_id": "self_attention", "answer": "no idea"}).json()
    assert r["level"] == "not_introduced"


def test_dotenv_loaded(tmp_path, monkeypatch):
    from backend import config
    (tmp_path / ".env").write_text("CTD_TEST_KEY=abc\n")
    monkeypatch.delenv("CTD_TEST_KEY", raising=False)
    config._load_dotenv(tmp_path / ".env")
    import os
    assert os.environ["CTD_TEST_KEY"] == "abc"
